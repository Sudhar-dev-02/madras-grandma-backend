const defaultFinderSettings = {
  enabled: true,
  autoOpen: true,
  title: 'A cup that feels like you.',
  description:
    'Tell Grandma how you like your coffee. Find your closest match in three little choices.',
};

const blankAnswers = {
  style: null,
  intensity: null,
  coffeePercent: null,
  note: 'any',
};

const intensityLabels = {
  smooth: 'Smooth & aromatic',
  balanced: 'Everyday balanced',
  bold: 'Bold & full-bodied',
};

function coffeePercentage(ratio) {
  if (!ratio) return null;
  const pair = ratio.match(/(\d{1,3})\s*[:/]\s*(\d{1,3})/);
  if (pair) {
    const coffee = Number(pair[1]),
      chicory = Number(pair[2]);
    return coffee + chicory === 100 && coffee > 0 ? coffee : null;
  }
  return /\b100\s*%\s*(?:pure\s*)?(?:coffee|arabica|robusta)/i.test(ratio) ? 100 : null;
}

function finderProfile(p) {
  const percent = coffeePercentage(p.ratio);
  const intensity = /bold|intense|strong/i.test(p.strength)
    ? 'bold'
    : /smooth|mellow|light/i.test(p.strength)
      ? 'smooth'
      : 'balanced';
  return {
    enabled: percent !== null,
    black: percent === 100,
    milk: true,
    intensity,
    coffeePercent: percent,
    ...p.finder,
  };
}

function finderProducts(products, style) {
  return products.filter((p) => {
    const f = finderProfile(p);
    return (
      p.active &&
      p.variants.some((v) => v.stock > 0) &&
      f.enabled &&
      f.coffeePercent !== null &&
      (!style || f[style])
    );
  });
}

function ratioChoices(products, intensity) {
  const target = intensity === 'smooth' ? 95 : intensity === 'bold' ? 75 : 85;
  return [...new Set(finderProducts(products, 'milk').map((p) => finderProfile(p).coffeePercent))]
    .filter(Boolean)
    .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))
    .slice(0, 3)
    .sort((a, b) => b - a);
}

function recommendCoffee(products, answers) {
  if (!answers.style || !answers.intensity) return null;
  const levels = { smooth: 0, balanced: 1, bold: 2 };
  return (
    finderProducts(products, answers.style)
      .map((p) => {
        const f = finderProfile(p);
        let score = 100 - Math.abs(levels[f.intensity] - levels[answers.intensity]) * 24;
        if (answers.style === 'milk' && answers.coffeePercent !== null)
          score -= Math.abs(f.coffeePercent - answers.coffeePercent) * 10;
        if (answers.style === 'black' && answers.note !== 'any')
          score += (
            answers.note === 'cocoa'
              ? /cocoa|chocolate/i.test(p.notes)
              : /fruit|caramel|toffee|sugar|sweet/i.test(p.notes)
          )
            ? 40
            : 0;
        return {
          product: p,
          score,
          exact:
            f.intensity === answers.intensity &&
            (answers.style !== 'milk' ||
              answers.coffeePercent === null ||
              f.coffeePercent === answers.coffeePercent),
        };
      })
      .sort((a, b) => b.score - a.score)[0] || null
  );
}

module.exports = {
  defaultFinderSettings,
  blankAnswers,
  intensityLabels,
  coffeePercentage,
  finderProfile,
  finderProducts,
  ratioChoices,
  recommendCoffee,
};

