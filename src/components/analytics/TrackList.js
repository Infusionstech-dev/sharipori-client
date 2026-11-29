"use client";

import { useEffect, useRef } from "react";
import { itemFromCard, track } from "@/lib/analytics";

// select_item, when what was clicked is one of these products' links.
export function trackSelectItem(event, listId, products) {
  const href = event.target.closest?.("a")?.getAttribute("href");
  const index = products.findIndex((product) => href === `/product/${product.slug}`);
  if (index >= 0) {
    track("select_item", {
      item_list_id: listId,
      item_list_name: listId,
      items: [itemFromCard(products[index], index)],
    });
  }
}

// Wraps a list of product cards: sends view_item_list when the products appear, and select_item
// when a card's product link is followed. Adds no box of its own to the layout.
export default function TrackList({ listId, products, children }) {
  const sent = useRef("");
  const key = `${listId}:${products.map((product) => product.id).join(",")}`;

  useEffect(() => {
    if (!products.length || sent.current === key) {
      return;
    }
    sent.current = key;
    track("view_item_list", {
      item_list_id: listId,
      item_list_name: listId,
      items: products.map((product, index) => itemFromCard(product, index)),
    });
  }, [key, listId, products]);

  return (
    <div className="contents" onClickCapture={(event) => trackSelectItem(event, listId, products)}>
      {children}
    </div>
  );
}
