"""Saved analyses and experiment history, scoped to the signed-in user."""

import json
from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from backend.api.errors import ApiError
from backend.auth.dependencies import Principal, require_principal
from backend.core.config import settings
from backend.db.database import get_db
from backend.db.models import Analysis, RunRecord

router = APIRouter(prefix="/api/v1", tags=["analyses"])

SUMMARY_METRICS = ("expected_return", "volatility", "sharpe_ratio", "max_drawdown")


class AnalysisCreate(BaseModel):
    """Body for POST /analyses: the exact request sent and the result returned."""

    kind: Literal["optimization", "backtest"]
    name: str = Field(min_length=1, max_length=120)
    notes: str = Field(default="", max_length=5000)
    request: dict
    result: dict


class AnalysisUpdate(BaseModel):
    """Body for PATCH /analyses/{id}."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    notes: str | None = Field(default=None, max_length=5000)


def _summary(kind: str, request: dict, result: dict) -> dict:
    summary: dict = {
        "assets": request.get("assets", []),
        "start_date": request.get("start_date"),
        "end_date": request.get("end_date"),
        "objective": request.get("objective"),
    }
    if kind == "optimization":
        metrics = result.get("metrics") or {}
        summary.update(
            {
                "method": request.get("method"),
                "return_estimator": result.get("return_estimator"),
                "metrics": {k: metrics.get(k) for k in SUMMARY_METRICS},
                "weights": result.get("weights", {}),
            }
        )
    else:
        summary["sharpe"] = {
            s.get("strategy"): (s.get("summary") or {}).get("sharpe")
            for s in result.get("strategies", [])
        }
    return summary


def _listing(a: Analysis) -> dict:
    return {
        "id": a.id,
        "kind": a.kind,
        "name": a.name,
        "notes": a.notes,
        "summary": a.summary,
        "created_at": a.created_at.isoformat(),
        "updated_at": a.updated_at.isoformat(),
    }


def _owned(db: Session, principal: Principal, analysis_id: str) -> Analysis:
    analysis = db.get(Analysis, analysis_id)
    if analysis is None or analysis.user_id != principal.user.id:
        raise ApiError(404, "This analysis does not exist or is not yours.")
    return analysis


def _ok(data: object = None) -> dict:
    return {"success": True, "data": data, "error": None}


@router.get("/analyses")
def list_analyses(
    kind: Literal["optimization", "backtest"] | None = None,
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """List the user's saved analyses, newest first."""
    query = select(Analysis).where(Analysis.user_id == principal.user.id)
    if kind:
        query = query.where(Analysis.kind == kind)
    rows = db.scalars(query.order_by(Analysis.created_at.desc())).all()
    return _ok([_listing(a) for a in rows])


@router.post("/analyses", status_code=201)
def create_analysis(
    body: AnalysisCreate,
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Save an analysis with its full request and result."""
    size = len(json.dumps(body.result)) + len(json.dumps(body.request))
    if size > settings.analysis_max_bytes:
        raise ApiError(413, "This analysis is too large to save.")
    analysis = Analysis(
        user_id=principal.user.id,
        kind=body.kind,
        name=body.name.strip(),
        notes=body.notes,
        request=body.request,
        result=body.result,
        summary=_summary(body.kind, body.request, body.result),
    )
    db.add(analysis)
    db.commit()
    return _ok(_listing(analysis))


@router.get("/analyses/{analysis_id}")
def get_analysis(
    analysis_id: str,
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Return one saved analysis including its full result."""
    a = _owned(db, principal, analysis_id)
    return _ok({**_listing(a), "request": a.request, "result": a.result})


@router.patch("/analyses/{analysis_id}")
def update_analysis(
    analysis_id: str,
    body: AnalysisUpdate,
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Rename an analysis or edit its notes."""
    a = _owned(db, principal, analysis_id)
    if body.name is not None:
        a.name = body.name.strip()
    if body.notes is not None:
        a.notes = body.notes
    db.commit()
    return _ok(_listing(a))


@router.delete("/analyses/{analysis_id}")
def delete_analysis(
    analysis_id: str,
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Permanently delete one saved analysis."""
    a = _owned(db, principal, analysis_id)
    db.delete(a)
    db.commit()
    return _ok({"id": analysis_id})


@router.get("/history")
def list_history(
    limit: int = Query(50, ge=1, le=200),
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """List the user's most recent optimization and backtest runs."""
    rows = db.scalars(
        select(RunRecord)
        .where(RunRecord.user_id == principal.user.id)
        .order_by(RunRecord.created_at.desc(), RunRecord.id.desc())
        .limit(limit)
    ).all()
    total = db.scalar(
        select(func.count())
        .select_from(RunRecord)
        .where(RunRecord.user_id == principal.user.id)
    )
    return _ok(
        {
            "total": total,
            "items": [
                {
                    "id": r.id,
                    "kind": r.kind,
                    "request": r.request,
                    "summary": r.summary,
                    "created_at": r.created_at.isoformat(),
                }
                for r in rows
            ],
        }
    )


@router.delete("/history")
def clear_history(
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Permanently delete the user's run history."""
    db.execute(delete(RunRecord).where(RunRecord.user_id == principal.user.id))
    db.commit()
    return _ok()
