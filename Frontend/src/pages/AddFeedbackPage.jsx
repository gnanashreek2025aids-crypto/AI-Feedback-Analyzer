import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts } from '../services/productService';
import { createFeedback } from '../services/feedbackService';
import { extractErrorMessage } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import SentimentBadge from '../components/SentimentBadge';
import { StarIcon } from '../components/Icons';

const AddFeedbackPage = () => {
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [productId, setProductId] = useState('');
  const [rating, setRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    const loadProducts = async () => {
      setLoadingProducts(true);
      try {
        const data = await getProducts({ limit: 100 });
        const list = data.products || [];
        setProducts(list);
        if (list.length > 0) {
          setProductId(list[0]._id);
        }
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load products.'));
      } finally {
        setLoadingProducts(false);
      }
    };
    loadProducts();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!productId) {
      setError('Please select a product.');
      return;
    }
    if (feedbackText.trim().length < 5) {
      setError('Please enter at least 5 characters of feedback.');
      return;
    }

    setSubmitting(true);
    setError('');
    setResult(null);
    try {
      const data = await createFeedback({
        productId,
        rating: Number(rating),
        feedbackText: feedbackText.trim(),
      });
      setResult(data.feedback);
      setFeedbackText('');
      setRating(5);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to submit feedback.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingProducts) {
    return <LoadingSpinner fullPage label="Loading product catalog..." />;
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <h2 className="page-heading">Submit Customer Feedback</h2>
          <p className="page-subheading">
            Feedback is automatically classified by our AI model for sentiment, issues, and keywords.
          </p>
        </div>
        <Link to="/feedback" className="btn btn-secondary">
          View All Feedback
        </Link>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {products.length === 0 ? (
        <div className="card empty-state">
          <p>No products are available yet. Add a product first before submitting feedback.</p>
          <Link to="/products" className="btn btn-primary" style={{ marginTop: '1rem' }}>
            Go to Product Management
          </Link>
        </div>
      ) : (
        <div className="two-col-grid">
          <div className="card">
            <div className="card-header">
              <h3>Feedback Form</h3>
            </div>
            <form onSubmit={handleSubmit} className="stack-form">
              <div className="form-group">
                <label htmlFor="feedback-product">Product</label>
                <select
                  id="feedback-product"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  required
                >
                  {products.map((product) => (
                    <option key={product._id} value={product._id}>
                      {product.name} ({product.category})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Customer Rating</label>
                <div className="star-rating-picker" role="radiogroup" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`star-btn ${star <= rating ? 'star-active' : ''}`}
                      onClick={() => setRating(star)}
                      aria-label={`${star} star${star > 1 ? 's' : ''}`}
                    >
                      <StarIcon filled={star <= rating} size={22} />
                    </button>
                  ))}
                  <span className="rating-text">{rating} out of 5</span>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="feedback-text">Customer Feedback</label>
                <textarea
                  id="feedback-text"
                  rows={5}
                  placeholder="Describe what worked well, any bugs, delivery delays, or feature suggestions..."
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  maxLength={2000}
                  required
                />
                <div className="char-counter">{feedbackText.length} / 2000 characters</div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Submitting & Analyzing with AI...' : 'Submit Feedback'}
              </button>
            </form>
          </div>

          <div className="card">
            <div className="card-header">
              <h3>AI Analysis Preview</h3>
            </div>
            {!result ? (
              <div className="empty-state">
                Submit feedback on the left to see real-time LLM sentiment classification, main
                issue extraction, and keywords.
              </div>
            ) : (
              <div className="analysis-result">
                <div className="analysis-row">
                  <span className="analysis-label">Sentiment</span>
                  <SentimentBadge sentiment={result.sentiment} />
                </div>
                <div className="analysis-row">
                  <span className="analysis-label">Analysis Status</span>
                  <span className={`status-pill status-${result.analysisStatus}`}>
                    {result.analysisStatus}
                  </span>
                </div>
                {result.analysisStatus === 'pending' && (
                  <div className="alert alert-warning">
                    Feedback was saved, but the AI service is currently unavailable. You can retry
                    analysis anytime from Feedback Management.
                  </div>
                )}
                <div className="analysis-block">
                  <h4>Main Customer Issue / Highlight</h4>
                  <p>{result.mainIssue || 'No major issue identified'}</p>
                </div>
                <div className="analysis-block">
                  <h4>AI Summary</h4>
                  <p>{result.aiSummary || 'Pending AI summary generation'}</p>
                </div>
                {result.keywords?.length > 0 && (
                  <div className="analysis-block">
                    <h4>Extracted Keywords</h4>
                    <div className="keyword-row">
                      {result.keywords.map((kw, idx) => (
                        <span key={`${kw}-${idx}`} className="keyword-tag">
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div style={{ marginTop: '1rem' }}>
                  <Link to="/feedback" className="btn btn-secondary btn-sm">
                    Manage Feedback
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AddFeedbackPage;

