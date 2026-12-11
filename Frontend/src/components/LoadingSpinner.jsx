const LoadingSpinner = ({ label = 'Loading...', fullPage = false }) => {
  return (
    <div className={fullPage ? 'loading-fullpage' : 'loading-inline'} role="status" aria-live="polite">
      <div className="spinner" />
      {label && <span className="loading-label">{label}</span>}
    </div>
  );
};

export default LoadingSpinner;

