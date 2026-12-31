import json

from django.core.serializers.json import DjangoJSONEncoder

from .models import AdminAuditLog


def record(actor, action: str, target, changes: dict | None = None, note: str = "") -> None:
    """Call inside the transaction that makes the change, so neither exists without the other."""
    AdminAuditLog.objects.create(
        actor=actor, action=action, target_type=target._meta.model_name, target_id=str(target.pk),
        target_label=str(target)[:200], note=note,
        changes=json.loads(json.dumps(changes or {}, cls=DjangoJSONEncoder)),
    )
