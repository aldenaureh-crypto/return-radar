import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function analyzeHistoricalOrders(ordersJson: string): Promise<string> {
  const msg = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: `You are a returns analytics expert. Analyze this Shopify store's last 90 days of order and return data. Identify patterns: which product types get returned most, which customer segments return most, which order characteristics (value, item count, shipping region) correlate with returns. Write a concise pattern summary that will be used to score future orders. Be specific with percentages and examples where possible.\n\n${ordersJson}`,
      },
    ],
  });
  const block = msg.content[0];
  return block.type === 'text' ? block.text : '';
}

type PredictionResult = {
  riskScore: number;
  riskReason: string;
  recommendedAction: 'send_size_guide' | 'send_confirmation_email' | 'include_packing_insert' | 'flag_for_review';
  actionDetail: string;
};

export async function predictOrderRisk(
  patternSummary: string,
  orderProfile: string
): Promise<PredictionResult | null> {
  try {
    const msg = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      messages: [
        {
          role: 'user',
          content: `You are a return prediction model for an e-commerce store. Here is the store's historical return pattern summary: ${patternSummary}. Here is the new order to analyze: ${orderProfile}. Assign a return risk score from 1 to 10 (1 = very unlikely to return, 10 = very likely to return). Then recommend exactly one preventive action from this list: 'send_size_guide' (send customer a size/fit guide before shipping), 'send_confirmation_email' (send a friendly pre-ship confirmation with product care tips), 'include_packing_insert' (add a note in the box with care or sizing info), 'flag_for_review' (merchant should manually review this order before shipping). Respond only in JSON with these exact fields: riskScore (integer 1-10), riskReason (string, max 2 sentences), recommendedAction (one of the four options above), actionDetail (one specific sentence telling the merchant exactly what to do).`,
        },
      ],
    });
    const block = msg.content[0];
    if (block.type !== 'text') return null;
    const json = block.text.match(/\{[\s\S]*\}/)?.[0];
    if (!json) return null;
    return JSON.parse(json) as PredictionResult;
  } catch {
    return null;
  }
}
