import time

from django.core.management.base import BaseCommand
from django.db import close_old_connections

from apps.notifications.service import deliver_next
from apps.tasks import run_all

EVERY = 5 * 60


class Command(BaseCommand):
    help = "Sends messages and does the regular work: reminders, unanswered requests, ending plans."

    def add_arguments(self, parser):
        parser.add_argument("--once", action="store_true", help="Do what is due now, then stop.")

    def handle(self, *args, once, **options):
        next_tasks = 0.0
        while True:
            close_old_connections()
            try:
                if time.monotonic() >= next_tasks:
                    next_tasks = time.monotonic() + EVERY
                    run_all()
                while deliver_next():
                    pass
            except Exception as error:
                if once:
                    raise
                # The database may be restarting. The next round tries again.
                self.stderr.write(f"Worker: {type(error).__name__}: {error}")
            if once:
                return
            time.sleep(3)
