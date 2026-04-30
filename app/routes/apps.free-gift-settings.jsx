import db from "../db.server";

export async function loader() {
  const settings = await db.freeGiftSetting.findUnique({
    where: {
      shop: "tester132-2.myshopify.com",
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