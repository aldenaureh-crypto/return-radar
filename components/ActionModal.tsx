'use client';

import { useState } from 'react';
import { Modal, TextContainer, TextField, Text, BlockStack, Box, Banner } from '@shopify/polaris';

type Props = {
  open: boolean;
  onClose: () => void;
  predictionId: string;
  orderId: string;
  shopifyOrderId: string;
  shop: string;
  orderNumber: string;
  customerEmail: string;
  customerFirstName: string;
  storeName: string;
  action: 'send_size_guide' | 'send_confirmation_email' | 'include_packing_insert' | 'flag_for_review' | null;
  actionDetail: string | null;
  onSuccess: () => void;
};

function sizeGuideEmail(orderNumber: string, firstName: string, storeName: string) {
  return {
    subject: `Quick note about your order #${orderNumber}`,
    body: `Hi ${firstName},\n\nThanks for your order! Before we ship, we wanted to share our size guide to make sure everything fits perfectly.\n\n[Size guide: please visit our website's size guide page or reply to this email for personalized recommendations.]\n\nIf anything doesn't look right, just reply to this email and we'll sort it out before it ships.\n\n— ${storeName} team`,
  };
}

function confirmationEmail(orderNumber: string, firstName: string, storeName: string) {
  return {
    subject: `Your order #${orderNumber} is on its way soon!`,
    body: `Hi ${firstName},\n\nWe're getting your order ready to ship and wanted to reach out with a quick note.\n\nHere are a few care tips to keep your items looking great:\n• Follow the care label instructions\n• Store in a cool, dry place\n• If you have any questions about your order, reply to this email\n\nWe appreciate your business!\n\n— ${storeName} team`,
  };
}

function packingInsert(storeName: string) {
  return `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Thank you for your order!
  — ${storeName}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CARE INSTRUCTIONS
Please follow the care label on your item.
For sizing questions, visit our website or
email us at support@${storeName.toLowerCase().replace(/\s+/g, '')}.com

We want you to love your purchase! If
anything isn't right, reach out before
returning and we'll make it right.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  `;
}

export default function ActionModal({
  open, onClose, predictionId, shopifyOrderId, shop,
  orderNumber, customerEmail, customerFirstName, storeName,
  action, actionDetail, onSuccess,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [initialized, setInitialized] = useState(false);

  if (open && !initialized) {
    if (action === 'send_size_guide') {
      const t = sizeGuideEmail(orderNumber, customerFirstName, storeName);
      setEmailSubject(t.subject);
      setEmailBody(t.body);
    } else if (action === 'send_confirmation_email') {
      const t = confirmationEmail(orderNumber, customerFirstName, storeName);
      setEmailSubject(t.subject);
      setEmailBody(t.body);
    }
    setInitialized(true);
  }

  if (!open) return null;

  async function handleSendEmail() {
    setLoading(true);
    await fetch('/api/actions/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        predictionId,
        to: customerEmail,
        subject: emailSubject,
        html: emailBody.replace(/\n/g, '<br>'),
        fromName: storeName,
      }),
    });
    setLoading(false);
    onSuccess();
    onClose();
  }

  async function handleFlagOrder() {
    setLoading(true);
    await fetch('/api/actions/flag-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ predictionId, shop, shopifyOrderId }),
    });
    setLoading(false);
    onSuccess();
    onClose();
  }

  if (action === 'include_packing_insert') {
    return (
      <Modal open={open} onClose={onClose} title="Packing Insert Template" primaryAction={{ content: 'Done', onAction: onClose }}>
        <Modal.Section>
          <BlockStack gap="300">
            <Text as="p" variant="bodyMd">Print or screenshot this insert and include it in the package:</Text>
            <Box background="bg-surface-secondary" padding="400" borderRadius="200">
              <pre style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap', fontSize: '13px' }}>
                {packingInsert(storeName)}
              </pre>
            </Box>
          </BlockStack>
        </Modal.Section>
      </Modal>
    );
  }

  if (action === 'flag_for_review') {
    return (
      <Modal
        open={open}
        onClose={onClose}
        title={`Flag order #${orderNumber} for review`}
        primaryAction={{ content: 'Tag in Shopify', onAction: handleFlagOrder, loading }}
        secondaryActions={[{ content: 'Cancel', onAction: onClose }]}
      >
        <Modal.Section>
          <TextContainer>
            <Text as="p">This will add a <strong>return-risk</strong> tag to the order in Shopify so you can filter and review it before shipping.</Text>
            {actionDetail && <Text as="p" tone="subdued">{actionDetail}</Text>}
          </TextContainer>
        </Modal.Section>
      </Modal>
    );
  }

  // Email modals
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={action === 'send_size_guide' ? 'Send Size Guide Email' : 'Send Confirmation Email'}
      primaryAction={{ content: `Send to ${customerEmail}`, onAction: handleSendEmail, loading }}
      secondaryActions={[{ content: 'Cancel', onAction: onClose }]}
    >
      <Modal.Section>
        <BlockStack gap="400">
          {actionDetail && <Banner tone="info"><p>{actionDetail}</p></Banner>}
          <TextField label="Subject" value={emailSubject} onChange={setEmailSubject} autoComplete="off" />
          <TextField
            label="Email body"
            value={emailBody}
            onChange={setEmailBody}
            multiline={8}
            autoComplete="off"
          />
        </BlockStack>
      </Modal.Section>
    </Modal>
  );
}
