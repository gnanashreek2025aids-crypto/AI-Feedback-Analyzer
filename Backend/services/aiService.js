const axios = require('axios');
const config = require('../config/env');

const VALID_SENTIMENTS = ['Positive', 'Negative', 'Neutral'];

const parseJsonFromText = (rawText) => {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response received from LLM service.');
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  return JSON.parse(cleaned);
};

const normalizeSentiment = (value) => {
  if (!value || typeof value !== 'string') return null;
  const match = VALID_SENTIMENTS.find(
    (allowed) => allowed.toLowerCase() === value.trim().toLowerCase()
  );
  return match || null;
};

const callLlmJson = async (systemPrompt, userPrompt) => {
  const useOpenAi =
    config.llmProvider === 'openai' ||
    (!config.geminiApiKey && Boolean(config.openaiApiKey));

  if (useOpenAi) {
    if (!config.openaiApiKey) {
      throw new Error('OPENAI_API_KEY is not configured.');
    }

    const endpoint = `${config.openaiBaseUrl.replace(/\/$/, '')}/chat/completions`;
    const response = await axios.post(
      endpoint,
      {
        model: config.openaiModel,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${config.openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: config.llmTimeoutMs,
      }
    );

    const content = response.data?.choices?.[0]?.message?.content;
    return parseJsonFromText(content);
  }

  if (!config.geminiApiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel
  )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

  const response = await axios.post(
    endpoint,
    {
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    },
    {
      headers: { 'Content-Type': 'application/json' },
      timeout: config.llmTimeoutMs,
    }
  );

  const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return parseJsonFromText(text);
};

const analyzeFeedbackText = async ({ feedbackText, rating, productName = '', category = '' }) => {
  const systemPrompt = [
    'You are an expert customer feedback analyst.',
    'Analyze the customer feedback and return ONLY valid JSON with these exact keys:',
    '{',
    '  "sentiment": "Positive" | "Negative" | "Neutral",',
    '  "mainIssue": "concise 3-10 word primary issue or highlight",',
    '  "keywords": ["up to 5 short lowercase keywords"],',
    '  "summary": "1-2 sentence concise summary of the customer feedback"',
    '}',
  ].join('\n');

  const userPrompt = [
    `Product: ${productName || 'Unknown'}`,
    `Category: ${category || 'General'}`,
    `Rating: ${rating} / 5`,
    `Feedback: "${feedbackText}"`,
  ].join('\n');

  try {
    const parsed = await callLlmJson(systemPrompt, userPrompt);
    const sentiment = normalizeSentiment(parsed.sentiment);
    if (!sentiment) {
      return {
        success: false,
        error: 'LLM returned an invalid sentiment classification.',
      };
    }

    return {
      success: true,
      data: {
        sentiment,
        mainIssue: typeof parsed.mainIssue === 'string' ? parsed.mainIssue.trim() : '',
        keywords: Array.isArray(parsed.keywords)
          ? parsed.keywords
              .map((k) => String(k).trim().toLowerCase())
              .filter(Boolean)
              .slice(0, 6)
          : [],
        aiSummary: typeof parsed.summary === 'string' ? parsed.summary.trim() : '',
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'AI analysis service is currently unavailable.',
    };
  }
};

const buildFallbackInsightsSummary = (feedbackItems, stats) => {
  if (!feedbackItems.length) {
    return {
      overallSentimentAnalysis: 'No customer feedback has been submitted yet.',
      commonComplaints: [],
      frequentlyReportedIssues: [],
      aiGeneratedSummaries: [],
      customerSuggestions: [],
      productImprovementRecommendations: [],
      qualityIssues: [],
      deliveryIssues: [],
      satisfactionTrends: 'Insufficient feedback volume to determine satisfaction trends.',
    };
  }

  const issueCounts = new Map();
  const complaints = [];
  const suggestions = [];
  const qualityIssues = [];
  const deliveryIssues = [];
  const summaries = [];

  for (const item of feedbackItems) {
    const text = item.feedbackText || '';
    const lower = text.toLowerCase();

    if (item.mainIssue) {
      issueCounts.set(item.mainIssue, (issueCounts.get(item.mainIssue) || 0) + 1);
    }

    if ((item.sentiment === 'Negative' || item.rating <= 2) && complaints.length < 5) {
      complaints.push(item.mainIssue || text.slice(0, 120));
    }

    if (
      (lower.includes('suggest') ||
        lower.includes('should') ||
        lower.includes('add ') ||
        lower.includes('feature') ||
        lower.includes('improve')) &&
      suggestions.length < 5
    ) {
      suggestions.push(text.slice(0, 140));
    }

    if (
      (lower.includes('quality') ||
        lower.includes('broken') ||
        lower.includes('defect') ||
        lower.includes('crash') ||
        lower.includes('bug')) &&
      qualityIssues.length < 5
    ) {
      qualityIssues.push(item.mainIssue || text.slice(0, 120));
    }

    if (
      (lower.includes('deliver') ||
        lower.includes('shipping') ||
        lower.includes('late') ||
        lower.includes('package') ||
        lower.includes('delay')) &&
      deliveryIssues.length < 5
    ) {
      deliveryIssues.push(item.mainIssue || text.slice(0, 120));
    }

    if (item.aiSummary && summaries.length < 5) {
      summaries.push(item.aiSummary);
    }
  }

  const topIssues = [...issueCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([issue, count]) => `${issue} (${count})`);

  const positivePct = stats.total ? Math.round((stats.positive / stats.total) * 100) : 0;
  const negativePct = stats.total ? Math.round((stats.negative / stats.total) * 100) : 0;

  return {
    overallSentimentAnalysis: `Analyzed ${stats.total} feedback entries: ${positivePct}% positive, ${negativePct}% negative, with an average rating of ${stats.averageRating} / 5.`,
    commonComplaints: complaints,
    frequentlyReportedIssues: topIssues,
    aiGeneratedSummaries:
      summaries.length > 0
        ? summaries
        : feedbackItems.slice(0, 4).map((f) => f.feedbackText.slice(0, 130)),
    customerSuggestions: suggestions,
    productImprovementRecommendations: [
      ...(complaints.length > 0
        ? ['Prioritize resolving top recurring negative customer complaints.']
        : []),
      ...(deliveryIssues.length > 0
        ? ['Audit shipping and fulfillment timelines to reduce delivery delays.']
        : []),
      ...(qualityIssues.length > 0
        ? ['Strengthen product QA checks before release or dispatch.']
        : []),
      'Continue tracking feedback sentiment trends after product updates.',
    ],
    qualityIssues,
    deliveryIssues,
    satisfactionTrends:
      positivePct >= 60
        ? 'Customer satisfaction is trending positive across recent submissions.'
        : negativePct >= 40
        ? 'Customer satisfaction shows elevated dissatisfaction that requires prompt attention.'
        : 'Customer satisfaction is mixed with opportunities for targeted improvements.',
  };
};

const ensureStringArray = (val) =>
  Array.isArray(val) ? val.map((item) => String(item).trim()).filter(Boolean).slice(0, 8) : [];

const generateInsightsSummary = async (feedbackItems) => {
  const stats = {
    total: feedbackItems.length,
    positive: feedbackItems.filter((f) => f.sentiment === 'Positive').length,
    negative: feedbackItems.filter((f) => f.sentiment === 'Negative').length,
    neutral: feedbackItems.filter((f) => f.sentiment === 'Neutral').length,
    averageRating: feedbackItems.length
      ? Number(
          (
            feedbackItems.reduce((acc, f) => acc + (Number(f.rating) || 0), 0) /
            feedbackItems.length
          ).toFixed(2)
        )
      : 0,
  };

  if (!feedbackItems.length) {
    return {
      stats,
      summary: buildFallbackInsightsSummary([], stats),
      aiFallbackUsed: false,
    };
  }

  const sampleRecords = feedbackItems.slice(0, 40).map((f) => ({
    product: f.productId?.name || 'Product',
    category: f.productId?.category || 'General',
    rating: f.rating,
    sentiment: f.sentiment,
    mainIssue: f.mainIssue || '',
    feedback: f.feedbackText,
  }));

  const systemPrompt = [
    'You are an executive product insights AI.',
    'Analyze the provided list of customer feedback items and return ONLY valid JSON with these exact keys:',
    '{',
    '  "overallSentimentAnalysis": "2-3 sentence overview of overall customer sentiment",',
    '  "commonComplaints": ["list of recurring complaints"],',
    '  "frequentlyReportedIssues": ["list of top reported issues"],',
    '  "aiGeneratedSummaries": ["key thematic summaries across products"],',
    '  "customerSuggestions": ["actionable suggestions requested by customers"],',
    '  "productImprovementRecommendations": ["concrete engineering/product/ops recommendations"],',
    '  "qualityIssues": ["product quality defects or bugs reported"],',
    '  "deliveryIssues": ["shipping, packaging, or delivery issues reported"],',
    '  "satisfactionTrends": "1-2 sentence summary of customer satisfaction trends"',
    '}',
  ].join('\n');

  const userPrompt = `Aggregate Stats: ${JSON.stringify(stats)}\nFeedback Records: ${JSON.stringify(
    sampleRecords
  )}`;

  try {
    const parsed = await callLlmJson(systemPrompt, userPrompt);
    return {
      stats,
      aiFallbackUsed: false,
      summary: {
        overallSentimentAnalysis:
          typeof parsed.overallSentimentAnalysis === 'string'
            ? parsed.overallSentimentAnalysis.trim()
            : buildFallbackInsightsSummary(feedbackItems, stats).overallSentimentAnalysis,
        commonComplaints: ensureStringArray(parsed.commonComplaints),
        frequentlyReportedIssues: ensureStringArray(parsed.frequentlyReportedIssues),
        aiGeneratedSummaries: ensureStringArray(parsed.aiGeneratedSummaries),
        customerSuggestions: ensureStringArray(parsed.customerSuggestions),
        productImprovementRecommendations: ensureStringArray(
          parsed.productImprovementRecommendations
        ),
        qualityIssues: ensureStringArray(parsed.qualityIssues),
        deliveryIssues: ensureStringArray(parsed.deliveryIssues),
        satisfactionTrends:
          typeof parsed.satisfactionTrends === 'string' ? parsed.satisfactionTrends.trim() : '',
      },
    };
  } catch {
    return {
      stats,
      aiFallbackUsed: true,
      summary: buildFallbackInsightsSummary(feedbackItems, stats),
    };
  }
};

module.exports = {
  analyzeFeedbackText,
  generateInsightsSummary,
  buildFallbackInsightsSummary,
};

