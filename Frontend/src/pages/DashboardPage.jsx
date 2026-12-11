import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { getAnalytics } from '../services/analyticsService';
import { extractErrorMessage } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import SentimentBadge from '../components/SentimentBadge';

const SENTIMENT_COLORS = {
  Positive: '#10b981',
  Negative: '#ef4444',
  Neutral: '#64748b',
  Pending: '#f59e0b',
};

const DashboardPage = () => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async (refresh = false) => {
    setLoading(true);
    setError('');
    try {
      const data = await getAnalytics(refresh ? { refresh: 'true' } : {});
      setAnalytics(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading && !analytics) {
    return <LoadingSpinner fullPage label="Loading analytics dashboard..." />;
  }

  const summary = analytics?.summary || {
    totalFeedback: 0,
    positiveFeedback: 0,
    negativeFeedback: 0,
    neutralFeedback: 0,
    pendingFeedback: 0,
    averageRating: 0,
  };

  const pieData = (analytics?.sentimentDistribution || []).filter((item) => item.value > 0);
  const trendData = analytics?.feedbackTrends || [];
  const recentFeedback = analytics?.recentFeedback || [];
  const frequentIssues = analytics?.frequentlyReportedIssues || [];

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <h2 className="page-heading">Overview</h2>
          <p className="page-subheading">
            Real-time customer feedback metrics, sentiment trends, and recurring issues.
          </p>
        </div>
        <div className="header-actions">
          {analytics?.cache && (
            <span className={`cache-pill ${analytics.cache.hit ? 'cache-hit' : 'cache-miss'}`}>
              {analytics.cache.hit ? 'Redis Cache Hit' : 'Live DB Query'}
            </span>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fetchAnalytics(true)}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <Link to="/feedback/new" className="btn btn-primary">
            + Add Feedback
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="stats-grid" aria-label="Feedback Summary Metrics">
        <div className="stat-card">
          <span className="stat-label">Total Feedback</span>
          <strong className="stat-value">{summary.totalFeedback}</strong>
          <span className="stat-hint">Avg rating: {summary.averageRating || 0} / 5</span>
        </div>
        <div className="stat-card stat-positive">
          <span className="stat-label">Positive Feedback</span>
          <strong className="stat-value">{summary.positiveFeedback}</strong>
          <span className="stat-hint">
            {summary.totalFeedback
              ? `${Math.round((summary.positiveFeedback / summary.totalFeedback) * 100)}% of total`
              : '0% of total'}
          </span>
        </div>
        <div className="stat-card stat-negative">
          <span className="stat-label">Negative Feedback</span>
          <strong className="stat-value">{summary.negativeFeedback}</strong>
          <span className="stat-hint">
            {summary.totalFeedback
              ? `${Math.round((summary.negativeFeedback / summary.totalFeedback) * 100)}% of total`
              : '0% of total'}
          </span>
        </div>
        <div className="stat-card stat-neutral">
          <span className="stat-label">Neutral Feedback</span>
          <strong className="stat-value">{summary.neutralFeedback}</strong>
          <span className="stat-hint">
            {summary.pendingFeedback > 0
              ? `${summary.pendingFeedback} pending AI analysis`
              : 'All analyzed'}
          </span>
        </div>
      </section>

      <section className="charts-grid">
        <div className="card">
          <div className="card-header">
            <h3>Sentiment Distribution</h3>
          </div>
          {pieData.length === 0 ? (
            <div className="empty-state">No feedback submitted yet to chart sentiment distribution.</div>
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={3}
                  >
                    {pieData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={SENTIMENT_COLORS[entry.name] || '#6366f1'}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Feedback Trends Over Time</h3>
          </div>
          {trendData.length === 0 ? (
            <div className="empty-state">Submit feedback to track daily sentiment volume trends.</div>
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="total" name="Total" stroke="#4f46e5" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="positive" name="Positive" stroke="#10b981" strokeWidth={2} />
                  <Line type="monotone" dataKey="negative" name="Negative" stroke="#ef4444" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      <section className="dashboard-bottom-grid">
        <div className="card">
          <div className="card-header">
            <h3>Recent Feedback</h3>
            <Link to="/feedback" className="text-link">
              View all
            </Link>
          </div>
          {recentFeedback.length === 0 ? (
            <div className="empty-state">
              No feedback records found. <Link to="/feedback/new">Add your first feedback</Link>.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Feedback</th>
                    <th>Rating</th>
                    <th>Sentiment</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentFeedback.map((item) => (
                    <tr key={item._id}>
                      <td className="font-medium">{item.productId?.name || 'Unknown'}</td>
                      <td className="truncate-cell" title={item.feedbackText}>
                        {item.feedbackText}
                      </td>
                      <td>{item.rating} / 5</td>
                      <td>
                        <SentimentBadge sentiment={item.sentiment} />
                      </td>
                      <td>{new Date(item.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Frequently Reported Issues</h3>
            <Link to="/insights" className="text-link">
              AI Insights
            </Link>
          </div>
          {frequentIssues.length === 0 ? (
            <div className="empty-state">No recurring issues detected yet.</div>
          ) : (
            <ul className="issue-list">
              {frequentIssues.map((item, idx) => (
                <li key={`${item.issue}-${idx}`} className="issue-item">
                  <span className="issue-text">{item.issue}</span>
                  <span className="issue-count">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};

export default DashboardPage;

