from __future__ import annotations

from typing import Optional

from sqlmodel import Session, select

from ..db.models import Patient


PRIMARY_PATIENT_LABEL = "Primary Patient"


def get_primary_patient(session: Session) -> Patient:
    patient = session.exec(select(Patient).order_by(Patient.id)).first()
    if patient:
        return patient

    patient = Patient(full_name=PRIMARY_PATIENT_LABEL)
    session.add(patient)
    session.flush()
    session.refresh(patient)
    return patient


def ensure_patient(session: Session, patient_id: Optional[int] = None) -> Patient:
    if patient_id is None:
        return get_primary_patient(session)

    patient = session.get(Patient, patient_id)
    if patient is None:
        raise ValueError(f"Patient with id {patient_id} does not exist")
    return patient
