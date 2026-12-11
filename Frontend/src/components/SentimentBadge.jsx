const SentimentBadge = ({ sentiment }) => {
  const normalized = (sentiment || 'Pending').toLowerCase();
  const classMap = {
    positive: 'badge badge-positive',
    negative: 'badge badge-negative',
    neutral: 'badge badge-neutral',
    pending: 'badge badge-pending',
  };

  return <span className={classMap[normalized] || 'badge badge-neutral'}>{sentiment || 'Pending'}</span>;
};

export default SentimentBadge;

