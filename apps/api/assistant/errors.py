class AssistantUnavailable(Exception):
    """The assistant cannot answer right now (model or embeddings unavailable)."""

    def __init__(self, detail: str | None = None):
        self.detail = detail or "The assistant is temporarily unavailable. Please try again later."
        super().__init__(self.detail)
