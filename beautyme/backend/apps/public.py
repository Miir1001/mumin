class PublicView:
    """Open to everyone. Skips the session, so responses do not depend on who asks."""

    authentication_classes = []
    permission_classes = []
