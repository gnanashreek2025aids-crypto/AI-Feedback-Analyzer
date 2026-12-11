import { useEffect, useState, useCallback } from 'react';
import { getAiSummary } from '../services/aiService';
import { extractErrorMessage } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';

const InsightListCard = ({ title, items = [], emptyText = 'No items detected yet.', tone = 'default' }) => (
  <div className="card">
    <div className="card-header">
      <h3>{title}</h3>
      <span className={`pill pill-${tone}`}>{items.length}</span>
    </div>
    {items.length === 0 ? (
      <p className="empty-state-inline">{emptyText}</p>
    ) : (
      <ul className="insight-list">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="insight-item">
            {typeof item === 'string' ? item : `${item.issue || item.label} (${item.count || 0})`}
          </li>
        ))}
      </ul>
    )}
  </div>
);

const AiInsightsPage = () => {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchInsights = useCallback(async (refresh = false) => {
    setLoading(true);
    setError('');
    try {
      const data = await getAiSummary(refresh ? { refresh: 'true' } : {});
      setInsights(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate AI insights.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  if (loading && !insights) {
    return <LoadingSpinner fullPage label="Generating AI insights from customer feedback..." />;
  }

  const summary = insights?.summary || {};
  const stats = insights?.stats || { total: 0, positive: 0, negative: 0, neutral: 0 };

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <h2 className="page-heading">AI Insights &amp; Issue Summarization</h2>
          <p className="page-subheading">
            Aggregated LLM analysis of complaints, product quality, delivery trends, and recommendations.
          </p>
        </div>
        <div className="header-actions">
          {insights?.cache && (
            <span className={`cache-pill ${insights.cache.hit ? 'cache-hit' : 'cache-miss'}`}>
              {insights.cache.hit ? 'Redis Cache Hit' : 'Fresh Generation'}
            </span>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fetchInsights(true)}
            disabled={loading}
          >
            {loading ? 'Analyzing...' : 'Regenerate Summary'}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {insights?.aiFallbackUsed && (
        <div className="alert alert-warning">
          External LLM service is currently unavailable or unconfigured. Showing aggregated insights
          computed from existing database records.
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3>Overall Sentiment Analysis</h3>
          <span className="results-count">{stats.total} feedback entries analyzed</span>
        </div>
        <p className="overall-summary-text">
          {summary.overallSentimentAnalysis ||
            'Submit customer feedback to generate an overall AI sentiment narrative.'}
        </p>

        {summary.satisfactionTrends && (
          <div className="trend-callout">
            <strong>Customer Satisfaction Trends:</strong> {summary.satisfactionTrends}
          </div>
        )}

        <div className="mini-stats-row">
          <div className="mini-stat mini-positive">
            <span>Positive</span>
            <strong>{stats.positive}</strong>
          </div>
          <div className="mini-stat mini-negative">
            <span>Negative</span>
            <strong>{stats.negative}</strong>
          </div>
          <div className="mini-stat mini-neutral">
            <span>Neutral</span>
            <strong>{stats.neutral}</strong>
          </div>
        </div>
      </div>

      <div className="insights-grid">
        <InsightListCard
          title="Common Complaints"
          items={summary.commonComplaints}
          tone="negative"
          emptyText="No recurring complaints identified."
        />
        <InsightListCard
          title="Frequently Reported Issues"
          items={summary.frequentlyReportedIssues}
          tone="warning"
          emptyText="No frequently reported issues yet."
        />
        <InsightListCard
          title="AI-Generated Summaries"
          items={summary.aiGeneratedSummaries}
          tone="primary"
          emptyText="AI summaries will appear once feedback is analyzed."
        />
        <InsightListCard
          title="Customer Suggestions"
          items={summary.customerSuggestions}
          tone="positive"
          emptyText="No customer suggestions extracted yet."
        />
        <InsightListCard
          title="Product Improvement Recommendations"
          items={summary.productImprovementRecommendations}
          tone="primary"
          emptyText="Recommendations will appear after feedback analysis."
        />
        <InsightListCard
          title="Quality & Delivery Issues"
          items={[...(summary.qualityIssues || []), ...(summary.deliveryIssues || [])]}
          tone="warning"
          emptyText="No product quality or delivery issues reported."
        />
      </div>
    </div>
  );
};

export default AiInsightsPage;

