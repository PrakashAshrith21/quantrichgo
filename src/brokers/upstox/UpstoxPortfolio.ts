// src/brokers/upstox/UpstoxPortfolio.ts
import { mapUpstoxPositions, mapUpstoxHoldings } from "./UpstoxMapper";
import { getUpstoxAccessTokenOrThrow } from "./UpstoxTokenProvider";

type UpstoxHttpError = {
  statusCode: number;
  message: string;
  details?: any;
};

async function upstoxGet(url: string) {
  const token = getUpstoxAccessTokenOrThrow();

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const err: UpstoxHttpError = {
      statusCode: res.status,
      message: `Upstox GET failed ${res.status}`,
      details: data,
    };
    throw err;
  }

  return data;
}

export async function fetchUpstoxPositions() {
  const data = await upstoxGet("https://api.upstox.com/v2/portfolio/short-term-positions");
  return mapUpstoxPositions(data);
}

export async function fetchUpstoxHoldings() {
  const data = await upstoxGet("https://api.upstox.com/v2/portfolio/long-term-holdings");
  return mapUpstoxHoldings(data);
}
