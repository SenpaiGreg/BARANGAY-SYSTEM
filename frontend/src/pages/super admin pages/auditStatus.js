export function getAuditStatus(trail) {
  const action = (trail?.action || '').toUpperCase();
  const status = (trail?.status || '').toLowerCase();

  if (status === 'failed' || status === 'declined') {
    return { label: status === 'failed' ? 'FAILED' : 'DECLINED', color: 'error' };
  }
  if (status === 'pending') return { label: 'PENDING', color: 'warning' };

  if (action.includes('LOGIN')) return { label: 'SUCCESS', color: 'success' };
  if (action === 'REVOKE DOCUMENT') return { label: 'REVOKED', color: 'error' };
  if (action === 'DOCUMENT NOT ISSUED') return { label: 'NOT ISSUED', color: 'warning' };
  if (action === 'PREPARE DOCUMENT' || action === 'UPDATE PREPARED DOCUMENT') {
    return { label: 'PREPARED', color: 'info' };
  }
  if (action === 'ISSUE DOCUMENT') return { label: 'ISSUED', color: 'secondary' };

  if (status === 'approved') return { label: 'APPROVED', color: 'success' };
  if (status === 'completed') return { label: 'SUCCESS', color: 'success' };
  return { label: status ? status.toUpperCase().replace(/_/g, ' ') : 'UNKNOWN', color: 'default' };
}
