import azure.functions as func
import logging
import os
import time
import requests

app = func.FunctionApp()

CONNECT_TIMEOUT = 10
READ_TIMEOUT = 120
MAX_ATTEMPTS = 2
RETRY_DELAY = 10

RETRYABLE_STATUS_CODES = {502, 503, 504}


@app.timer_trigger(
    schedule="0 0 17 * * *",
    arg_name="myTimer",
    run_on_startup=False,
    use_monitor=True
)
def ResetAntreanTimer(myTimer: func.TimerRequest) -> None:

    logging.info("Timer Trigger AntriSehat mulai dijalankan.")

    if myTimer.past_due:
        logging.warning("Timer Trigger terlambat dijalankan.")

    api_url = os.getenv("ANTRISEHAT_API_URL")

    if not api_url:
        logging.error("ANTRISEHAT_API_URL belum dikonfigurasi.")
        raise RuntimeError("ANTRISEHAT_API_URL belum tersedia.")

    endpoint = api_url.rstrip("/") + "/api/scheduler/run"

    headers = {}

    scheduler_token = os.getenv("SCHEDULER_TOKEN")

    if scheduler_token:
        headers["X-Scheduler-Token"] = scheduler_token

    for attempt in range(1, MAX_ATTEMPTS + 1):

        logging.info(
            "Percobaan reset antrean %s/%s.",
            attempt,
            MAX_ATTEMPTS
        )

        try:
            response = requests.post(
                endpoint,
                headers=headers,
                timeout=(CONNECT_TIMEOUT, READ_TIMEOUT)
            )

            response.raise_for_status()

        except requests.exceptions.RequestException as exc:

            retryable = isinstance(
                exc,
                (
                    requests.exceptions.Timeout,
                    requests.exceptions.ConnectionError
                )
            )

            if isinstance(exc, requests.exceptions.HTTPError):
                retryable = (
                    exc.response is not None
                    and exc.response.status_code
                    in RETRYABLE_STATUS_CODES
                )

            if not retryable or attempt == MAX_ATTEMPTS:
                logging.exception("Gagal menghubungi API AntriSehat.")
                raise

            logging.warning(
                "Gangguan sementara pada API AntriSehat: %s. "
                "Mencoba kembali dalam %s detik.",
                type(exc).__name__,
                RETRY_DELAY
            )

            time.sleep(RETRY_DELAY)
            continue

        try:
            result = response.json()

        except ValueError:
            logging.exception(
                "Response API bukan JSON yang valid."
            )
            raise

        logging.info(
            "Reset antrean berhasil. Updated rows: %s",
            result.get("updated_rows")
        )

        logging.info(
            "Pesan backend: %s",
            result.get("message")
        )

        return