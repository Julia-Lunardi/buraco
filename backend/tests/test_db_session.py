"""The engine's connect hook: a connect that times out is tried once more, not twice."""

import pytest

from app.db import session


class FakeDialect:
    def __init__(self, failures: int):
        self.failures = failures
        self.calls = 0

    def connect(self, *cargs, **cparams):
        self.calls += 1
        if self.calls <= self.failures:
            raise TimeoutError
        return "connection"


def test_a_timed_out_connect_is_retried_once():
    dialect = FakeDialect(failures=1)
    assert session._connect_with_retry(dialect, None, [], {}) == "connection"
    assert dialect.calls == 2


def test_two_timeouts_give_up():
    dialect = FakeDialect(failures=2)
    with pytest.raises(TimeoutError):
        session._connect_with_retry(dialect, None, [], {})
    assert dialect.calls == session.CONNECT_ATTEMPTS


def test_the_engine_pools_and_times_out_connects():
    pool = session.engine.sync_engine.pool
    assert pool.size() == 3 and pool._recycle == 1800 and pool._pre_ping
    assert session._connect_args["timeout"] == session.CONNECT_TIMEOUT_SECONDS
