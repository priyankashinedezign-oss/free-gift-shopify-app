import { useLoaderData, Form, useActionData } from "react-router";
import { useState } from "react";
import { authenticate } from "../shopify.server";
import db from "../db.server";

import {
  Page,
  Card,
  BlockStack,
  Text,
  TextField,
  Button,
  Checkbox,
  Banner,
} from "@shopify/polaris";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);

  const settings = await db.freeGiftSetting.findUnique({
    where: { shop: session.shop },
  });

  return {
    settings: settings || {
      enabled: true,
      threshold: 100000,
      giftVariantId: "",
    },
  };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();

  const enabled = formData.get("enabled") === "true";
  const threshold = Number(formData.get("threshold")) || 100000;
  const giftVariantId = formData.get("giftVariantId") || "";

  await db.freeGiftSetting.upsert({
    where: { shop: session.shop },
    update: {
      enabled,
      threshold,
      giftVariantId,
    },
    create: {
      shop: session.shop,
      enabled,
      threshold,
      giftVariantId,
    },
  });

  return { success: true };
};

export default function Index() {
  const { settings } = useLoaderData();
  const actionData = useActionData();

  const [enabled, setEnabled] = useState(Boolean(settings.enabled));
  const [threshold, setThreshold] = useState(String(settings.threshold || 100000));
  const [giftVariantId, setGiftVariantId] = useState(
    String(settings.giftVariantId || "")
  );

  async function openProductPicker() {
    const selection = await window.shopify.resourcePicker({
      type: "product",
      multiple: false,
      action: "select",
    });

    if (!selection || selection.length === 0) return;

    const product = selection[0];
    const firstVariant = product.variants?.[0];

    if (!firstVariant?.id) return;

    const variantId = firstVariant.id.split("/").pop();
    setGiftVariantId(variantId);
  }

  return (
    <Page title="Free Gift Settings">
      <BlockStack gap="400">
        {actionData?.success && (
          <Banner tone="success">Settings saved successfully.</Banner>
        )}

        <Card>
          <Form method="post">
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">
                Free Gift Rule
              </Text>

              <Checkbox
                label="Enable free gift"
                checked={enabled}
                onChange={(checked) => setEnabled(checked)}
              />

              <input type="hidden" name="enabled" value={enabled ? "true" : "false"} />

              <TextField
                label="Cart threshold in cents/paise"
                name="threshold"
                value={threshold}
                onChange={setThreshold}
                type="number"
                autoComplete="off"
                helpText="Example: ₹1000 = 100000"
              />

              <TextField
                label="Gift variant ID"
                name="giftVariantId"
                value={giftVariantId}
                onChange={setGiftVariantId}
                autoComplete="off"
                helpText="Example: 49072412754162"
              />

              <Button onClick={openProductPicker}>
                Select Gift Product
              </Button>

              <Button submit variant="primary">
                Save settings
              </Button>
            </BlockStack>
          </Form>
        </Card>
      </BlockStack>
    </Page>
  );
}