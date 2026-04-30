import db from "../db.server";

export async function loader({ request }) {
  const url = new URL(request.url);

  const shop =
    url.searchParams.get("shop") || "tester132-2.myshopify.com";

  const settings = await db.freeGiftSetting.findUnique({
    where: {
      shop,
    },
  });

  const data =
    settings || {
      enabled: true,
      threshold: 100000,
      giftVariantId: "49072412754162",
    };

  return new Response(JSON.stringify(data), {
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}