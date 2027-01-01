function normalizeNumber(raw) {
  return Number(raw.replace(/[^0-9.]/g, ''));
}

function normalizeUrl(raw) {
  return raw.trim().replace(/[.,;:!?)]+$/, '').toLowerCase();
}

export function validateDraftAgainstVault(params) {
  const { product, brandProfile, platform } = params || {};
  const text = typeof params?.text === 'string' ? params.text : '';
  const allProducts = Array.isArray(params?.allProducts) ? params.allProducts : [product];
  const issues = [];

  // 1. Extract and check every currency price mentioned
  const priceRegex = /(?:₦|NGN\s*|\$|USD\s*)\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\b\d+(?:\.\d+)?k\b/gi;
  const extractedPrices = Array.from(new Set(text.match(priceRegex) ?? []));

  const allowedNumericPrices = new Set([product.price]);
  for (const p of allProducts) {
    if (p && p.active) allowedNumericPrices.add(p.price);
  }

  for (const rawPrice of extractedPrices) {
    const lower = rawPrice.toLowerCase();
    let numeric = 0;
    if (lower.endsWith('k')) {
      numeric = parseFloat(lower.slice(0, -1)) * 1000;
    } else {
      numeric = normalizeNumber(rawPrice);
    }

    if (Number.isNaN(numeric) || numeric === 0) continue;

    // Ignore exact X API micro-prices ($0.015, $0.20, $0.005) if discussing pricing stack
    if (numeric < 1) continue;

    const matchesSelectedProduct = numeric === product.price;
    const matchesAnyProduct = allowedNumericPrices.has(numeric);

    if (!matchesSelectedProduct && !matchesAnyProduct) {
      issues.push({
        severity: 'error',
        rule: 'price',
        found: rawPrice,
        expected: `${product.currency === 'NGN' ? '₦' : '$'}${product.price.toLocaleString('en-US')}`,
        message: `Unauthorized price "${rawPrice}" does not exist in knowledge_base for ${product.name}.`,
      });
    } else if (!matchesSelectedProduct && matchesAnyProduct) {
      issues.push({
        severity: 'warning',
        rule: 'price',
        found: rawPrice,
        expected: `${product.currency === 'NGN' ? '₦' : '$'}${product.price.toLocaleString('en-US')}`,
        message: `Price "${rawPrice}" belongs to a different course in knowledge_base, not ${product.name}.`,
      });
    }
  }

  // 2. Check invented discounts / promos
  const discountRegex = /\b(\d{1,2}%\s*(?:off|discount|slash)|half[\s-]price|free\s+(?:seat|course|cohort|access))\b/gi;
  const extractedDiscounts = Array.from(new Set(text.match(discountRegex) ?? []));
  const approvedLower = (product.approvedDiscounts || []).map((d) => d.toLowerCase());

  for (const disc of extractedDiscounts) {
    const isApproved = approvedLower.some((a) => disc.toLowerCase().includes(a));
    if (!isApproved) {
      issues.push({
        severity: 'error',
        rule: 'discount',
        found: disc,
        expected:
          product.approvedDiscounts && product.approvedDiscounts.length > 0
            ? product.approvedDiscounts.join(', ')
            : 'No active discount',
        message: `Unapproved discount claim "${disc}" blocked. Only database-approved offers are allowed.`,
      });
    }
  }

  // 3. Check URLs and checkout domains
  const urlRegex = /https?:\/\/[^\s"'<>]+|(?:selar\.co|paystack\.com|bit\.ly|tinyurl\.com|t\.me)\/[^\s"'<>]+/gi;
  const extractedUrls = Array.from(new Set((text.match(urlRegex) ?? []).map(normalizeUrl)));

  const allowedUrls = new Set(
    [product?.checkoutUrl, brandProfile?.pinnedBioUrl, brandProfile?.telegramOnboardingUrl]
      .filter((u) => typeof u === 'string' && u.trim())
      .map(normalizeUrl)
  );

  for (const url of extractedUrls) {
    const full = url.startsWith('http') ? url : `https://${url}`;
    const isAuthorized = Array.from(allowedUrls).some(
      (allowed) => full === allowed || url === allowed
    );

    if (!isAuthorized) {
      issues.push({
        severity: 'error',
        rule: 'url',
        found: url,
        expected: product.checkoutUrl,
        message: `Unauthorized URL "${url}" does not match the verified ${product.checkoutProvider} link or pinned bio link.`,
      });
    }
  }

  // 4. X (Twitter) Pay-Per-Use Link Cost Guard ($0.015 vs $0.20)
  const isX = platform === 'x_linkfree';
  const xHasUrl = extractedUrls.length > 0;
  const xPostCostUsd = xHasUrl ? 0.2 : 0.015;
  if (isX && xHasUrl) {
    issues.push({
      severity: 'warning',
      rule: 'x_link_cost',
      found: extractedUrls.join(', '),
      expected: 'Bio link reference (no raw URL)',
      message:
        'Raw URL inside an X post increases pay-per-use cost from $0.015 to $0.20 (13.3×). Move the link to your pinned bio or DM auto-reply.',
    });
  }

  // 5. Check cohort date mismatches (look for ISO YYYY-MM-DD dates)
  const isoDateRegex = /\b20\d{2}-\d{2}-\d{2}\b/g;
  const foundDates = Array.from(new Set(text.match(isoDateRegex) ?? []));
  for (const d of foundDates) {
    if (d !== product.cohortDate) {
      issues.push({
        severity: 'error',
        rule: 'date',
        found: d,
        expected: product.cohortDate,
        message: `Cohort date "${d}" does not match the verified start date ${product.cohortDate} for ${product.name}.`,
      });
    }
  }

  // 6. Check common software spelling drifts
  const spellingMap = [
    { wrong: /\bquick\s+books\b/i, right: 'QuickBooks' },
    { wrong: /\bmoneybooks\b/i, right: 'Moniebooks' },
    { wrong: /\bshopurban\b/i, right: 'Shop Urban' },
    { wrong: /\bciscotutors?\b/i, right: 'CISCO Tutors' },
    { wrong: /\bc\s+tutors\b/i, right: 'CISCO Tutors' },
    { wrong: /\bzohobooks\b/i, right: 'Zoho Books' },
  ];

  for (const rule of spellingMap) {
    const m = text.match(rule.wrong);
    if (m) {
      issues.push({
        severity: 'warning',
        rule: 'software_spelling',
        found: m[0],
        expected: rule.right,
        message: `Standardize brand spelling from "${m[0]}" to "${rule.right}".`,
      });
    }
  }

  const hasError = issues.some((i) => i.severity === 'error');

  return {
    passed: !hasError,
    issues,
    extractedPrices,
    extractedUrls,
    extractedDiscounts,
    xPostCostUsd,
    checkedAt: new Date().toISOString(),
  };
}
