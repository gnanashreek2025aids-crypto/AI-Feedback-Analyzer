import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  getFeedbackList,
  updateFeedback,
  deleteFeedback,
} from '../services/feedbackService';
import { getProducts } from '../services/productService';
import { analyzeFeedback } from '../services/aiService';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../components/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import SentimentBadge from '../components/SentimentBadge';

const FeedbackManagementPage = () => {
  const { user, isAdmin } = useAuth();
  const [feedbackList, setFeedbackList] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  const [filters, setFilters] = useState({
    search: '',
    productId: '',
    category: '',
    sentiment: '',
    page: 1,
    limit: 8,
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    pages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  // Edit modal state
  const [editingItem, setEditingItem] = useState(null);
  const [editText, setEditText] = useState('');
  const [editRating, setEditRating] = useState(5);
  const [savingEdit, setSavingEdit] = useState(false);

  // Retry AI state
  const [retryingId, setRetryingId] = useState(null);

  const loadProducts = useCallback(async () => {
    try {
      const data = await getProducts({ limit: 100 });
      const items = data.products || [];
      setProducts(items);
      const uniqueCats = [...new Set(items.map((p) => p.category).filter(Boolean))];
      setCategories(uniqueCats);
    } catch {
      // Products dropdown will gracefully remain empty if request fails
    }
  }, []);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page: filters.page,
        limit: filters.limit,
      };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.productId) params.productId = filters.productId;
      if (filters.category) params.category = filters.category;
      if (filters.sentiment) params.sentiment = filters.sentiment;

      const data = await getFeedbackList(params);
      setFeedbackList(data.feedback || []);
      setPagination(data.pagination || { total: 0, page: 1, pages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load feedback records.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({
      ...prev,
      [field]: value,
      page: 1,
    }));
  };

  const handleResetFilters = () => {
    setFilters({
      search: '',
      productId: '',
      category: '',
      sentiment: '',
      page: 1,
      limit: 8,
    });
  };

  const canModify = (item) => {
    if (isAdmin) return true;
    const ownerId = item.userId?._id || item.userId;
    return ownerId && user?._id && ownerId === user._id;
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setEditText(item.feedbackText);
    setEditRating(item.rating);
    setError('');
    setActionMessage('');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editText.trim()) {
      setError('Feedback text cannot be empty.');
      return;
    }
    setSavingEdit(true);
    setError('');
    try {
      await updateFeedback(editingItem._id, {
        feedbackText: editText.trim(),
        rating: Number(editRating),
      });
      setEditingItem(null);
      setActionMessage('Feedback updated and re-analyzed successfully.');
      loadFeedback();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update feedback.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this feedback?')) return;
    setError('');
    setActionMessage('');
    try {
      await deleteFeedback(id);
      setActionMessage('Feedback deleted successfully.');
      loadFeedback();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete feedback.'));
    }
  };

  const handleRetryAi = async (id) => {
    setRetryingId(id);
    setError('');
    setActionMessage('');
    try {
      const res = await analyzeFeedback({ feedbackId: id });
      if (res.feedback?.analysisStatus === 'completed') {
        setActionMessage('AI sentiment analysis completed.');
      } else {
        setError(res.message || 'AI service is still unavailable. Feedback remains pending.');
      }
      loadFeedback();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to retry AI analysis.'));
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <h2 className="page-heading">Feedback Management</h2>
          <p className="page-subheading">
            Search, filter, inspect AI sentiment analysis, and manage customer feedback.
          </p>
        </div>
        <Link to="/feedback/new" className="btn btn-primary">
          + Add Feedback
        </Link>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {actionMessage && (
        <div className="alert alert-success" role="status">
          {actionMessage}
        </div>
      )}

      <div className="card filter-card">
        <div className="filter-grid">
          <div className="form-group">
            <label htmlFor="search-feedback">Search Feedback</label>
            <input
              id="search-feedback"
              type="search"
              placeholder="Search text, issue, or summary..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="filter-product">Product</label>
            <select
              id="filter-product"
              value={filters.productId}
              onChange={(e) => handleFilterChange('productId', e.target.value)}
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              value={filters.category}
              onChange={(e) => handleFilterChange('category', e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="filter-sentiment">AI Sentiment</label>
            <select
              id="filter-sentiment"
              value={filters.sentiment}
              onChange={(e) => handleFilterChange('sentiment', e.target.value)}
            >
              <option value="">All Sentiments</option>
              <option value="Positive">Positive</option>
              <option value="Negative">Negative</option>
              <option value="Neutral">Neutral</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
        </div>

        <div className="filter-actions">
          <span className="results-count">
            Showing {feedbackList.length} of {pagination.total} feedback entries
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetFilters}>
            Reset Filters
          </button>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <LoadingSpinner label="Loading feedback..." />
        ) : feedbackList.length === 0 ? (
          <div className="empty-state">
            No matching feedback found. Try adjusting your filters or{' '}
            <Link to="/feedback/new">submit new feedback</Link>.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer Feedback</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Rating</th>
                  <th>AI Sentiment</th>
                  <th>Submitted</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {feedbackList.map((item) => (
                  <tr key={item._id}>
                    <td className="feedback-cell">
                      <p className="feedback-text-main">{item.feedbackText}</p>
                      {item.aiSummary && (
                        <p className="feedback-ai-note">
                          <strong>AI Summary:</strong> {item.aiSummary}
                        </p>
                      )}
                      {item.keywords?.length > 0 && (
                        <div className="keyword-row">
                          {item.keywords.slice(0, 4).map((kw, idx) => (
                            <span key={`${kw}-${idx}`} className="keyword-tag">
                              {kw}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="font-medium">{item.productId?.name || 'N/A'}</td>
                    <td>{item.productId?.category || 'N/A'}</td>
                    <td>
                      <span className="rating-pill">{item.rating} / 5</span>
                    </td>
                    <td>
                      <div className="sentiment-cell">
                        <SentimentBadge sentiment={item.sentiment} />
                        {item.analysisStatus !== 'completed' && (
                          <button
                            type="button"
                            className="btn-inline-retry"
                            onClick={() => handleRetryAi(item._id)}
                            disabled={retryingId === item._id}
                          >
                            {retryingId === item._id ? 'Analyzing...' : 'Retry AI'}
                          </button>
                        )}
                      </div>
                    </td>
                    <td>{new Date(item.createdAt).toLocaleDateString()}</td>
                    <td>
                      {canModify(item) ? (
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEditModal(item)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(item._id)}
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <span className="muted-tag">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.pages > 1 && (
          <div className="pagination">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page <= 1}
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
            >
              Previous
            </button>
            <span className="pagination-info">
              Page {pagination.page} of {pagination.pages}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page >= pagination.pages}
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {editingItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
          <div className="modal-card">
            <div className="modal-header">
              <h3 id="edit-modal-title">Edit Feedback</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setEditingItem(null)}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="modal-form">
              <div className="form-group">
                <label htmlFor="edit-rating">Rating (1-5)</label>
                <select
                  id="edit-rating"
                  value={editRating}
                  onChange={(e) => setEditRating(Number(e.target.value))}
                >
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>
                      {r} Star{r > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="edit-feedback-text">Feedback Text</label>
                <textarea
                  id="edit-feedback-text"
                  rows={4}
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  required
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingItem(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Saving & Analyzing...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FeedbackManagementPage;

