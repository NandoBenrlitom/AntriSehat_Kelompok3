
import azure.functions as func
import logging
import os
import requests

app = func.FunctionApp()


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

    try:
        response = requests.post(
            endpoint,
            headers=headers,
            timeout=30
        )

        response.raise_for_status()

        result = response.json()

        logging.info(
            "Reset antrean berhasil. Updated rows: %s",
            result.get("updated_rows")
        )

        logging.info(
            "Pesan backend: %s",
            result.get("message")
        )

    except requests.exceptions.RequestException:
        logging.exception("Gagal menghubungi API AntriSehat.")
        raise

    except ValueError:
        logging.exception("Response API bukan JSON yang valid.")
        raise
