"use client";

import { useState } from "react";
import { listValueDocs, putValueDoc, removeValueDoc } from "@/app/value/actions";
import { type DocStore, browserStore } from "@/lib/value/store";
import type { Market, RealPortfolio } from "@/lib/value/types";
import { ValueLab } from "./ValueLab";

const cloud: DocStore = { list: listValueDocs, put: putValueDoc, remove: removeValueDoc };

export function AppValueLab({ demo, market, real }: { demo: boolean; market: Market | null; real: RealPortfolio | null }) {
  const [store] = useState<DocStore>(() => (demo ? browserStore() : cloud));
  return <ValueLab store={store} livePrices={market} realPortfolio={real} />;
}
