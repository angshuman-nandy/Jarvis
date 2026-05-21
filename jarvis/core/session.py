import uuid
from dataclasses import dataclass, field
from time import time


@dataclass
class Session:
    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    created_at: float = field(default_factory=time)
    metadata: dict = field(default_factory=dict)
