import time
import uuid

from fastapi import HTTPException


def stamp():
    return int(time.time())


def uid():
    return str(uuid.uuid4())



def fail(status, message):
    raise HTTPException(status, message)
