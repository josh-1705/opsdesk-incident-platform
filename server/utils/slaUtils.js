const SLA_TARGETS_MINUTES = {
  Critical: { responseMins: 15, resolutionMins: 120 },
  High: { responseMins: 30, resolutionMins: 240 },
  Medium: { responseMins: 120, resolutionMins: 1440 },
  Low: { responseMins: 240, resolutionMins: 4320 },
};

function getSlaTargets(severity) {
  return SLA_TARGETS_MINUTES[severity] || SLA_TARGETS_MINUTES.Medium;
}

function buildSlaDeadlines(createdAt, severity) {
  const baseTime = new Date(createdAt || Date.now()).getTime();
  const { responseMins, resolutionMins } = getSlaTargets(severity);

  return {
    responseDeadline: new Date(baseTime + responseMins * 60000),
    resolutionDeadline: new Date(baseTime + resolutionMins * 60000),
  };
}

function computeSlaInfo(incident, nowInput = new Date()) {
  const createdAt = new Date(incident.createdAt || nowInput);
  const { responseMins, resolutionMins } = getSlaTargets(incident.severity);

  const fallback = buildSlaDeadlines(createdAt, incident.severity);
  const responseDeadline = incident.responseDeadline
    ? new Date(incident.responseDeadline)
    : fallback.responseDeadline;
  const resolutionDeadline = incident.resolutionDeadline
    ? new Date(incident.resolutionDeadline)
    : fallback.resolutionDeadline;

  const firstRespondedAt = incident.firstRespondedAt
    ? new Date(incident.firstRespondedAt)
    : null;

  const now = new Date(nowInput);
  const isFinished =
    incident.status === 'Resolved' || incident.status === 'Closed';

  let status = 'On Track';

  if (isFinished) {
    const completionDate = new Date(
      incident.resolvedAt || incident.closedAt || incident.updatedAt || now
    );
    if (completionDate.getTime() > resolutionDeadline.getTime()) {
      status = 'Breached';
    }
  } else {
    const nowMs = now.getTime();
    const createdMs = createdAt.getTime();
    const resDeadlineMs = resolutionDeadline.getTime();
    const respDeadlineMs = responseDeadline.getTime();

    const resolutionElapsedRatio =
      resDeadlineMs > createdMs ? (nowMs - createdMs) / (resDeadlineMs - createdMs) : 1;
    const awaitingResponse = incident.status === 'New' && !firstRespondedAt;
    const responseElapsedRatio =
      respDeadlineMs > createdMs ? (nowMs - createdMs) / (respDeadlineMs - createdMs) : 1;

    if (nowMs > resDeadlineMs || (awaitingResponse && nowMs > respDeadlineMs)) {
      status = 'Breached';
    } else if (
      resolutionElapsedRatio >= 0.75 ||
      (awaitingResponse && responseElapsedRatio >= 0.75)
    ) {
      status = 'At Risk';
    }
  }

  const responseMet = firstRespondedAt
    ? firstRespondedAt.getTime() <= responseDeadline.getTime()
    : incident.status !== 'New'
      ? true
      : now.getTime() <= responseDeadline.getTime();

  return {
    responseTargetMins: responseMins,
    resolutionTargetMins: resolutionMins,
    responseDeadline,
    resolutionDeadline,
    firstRespondedAt,
    responseMet,
    status,
  };
}

module.exports = {
  SLA_TARGETS_MINUTES,
  getSlaTargets,
  buildSlaDeadlines,
  computeSlaInfo,
};
