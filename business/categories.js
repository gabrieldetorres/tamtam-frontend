const STORAGE_KEY = 'tamtam_ingredient_categories';

function storage() {
    if (typeof window === 'undefined') return null;

    try {
        return window.localStorage ?? null;
    } catch {
        return null;
    }
}

export function getStoredCategories() {
    const s = storage();
    if (!s) return [];

    try {
        const parsed = JSON.parse(s.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(parsed)
            ? parsed.map(x => String(x || '').trim()).filter(Boolean)
            : [];
    } catch {
        return [];
    }
}

function writeStoredCategories(list) {
    const s = storage();
    if (!s) return;

    try {
        s.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
        // Ignore storage quota or private-mode errors.
    }
}

export function saveCategory(name) {
    const clean = String(name || '').trim();
    if (!clean) return '';

    const current = getStoredCategories();
    const existing = current.find(c => c.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;

    writeStoredCategories([...current, clean]);
    return clean;
}

export function removeStoredCategory(name) {
    const target = String(name || '').trim().toLowerCase();
    const next = getStoredCategories().filter(c => c.toLowerCase() !== target);
    writeStoredCategories(next);
}

export function allCategories(ingredients = []) {
    const seen = new Map();

    for (const item of ingredients) {
        const cat = String(item?.category || '').trim();
        if (cat && !seen.has(cat.toLowerCase())) {
            seen.set(cat.toLowerCase(), cat);
        }
    }

    for (const cat of getStoredCategories()) {
        if (cat && !seen.has(cat.toLowerCase())) {
            seen.set(cat.toLowerCase(), cat);
        }
    }

    return [...seen.values()];
}

export function groupByCategory(ingredients = []) {
    const cats = allCategories(ingredients);
    const groups = cats.map(name => ({
        name,
        uncategorized: false,
        items: ingredients.filter(
            i => String(i?.category || '').trim().toLowerCase() === name.toLowerCase()
        ),
    }));

    const uncategorized = ingredients.filter(i => !String(i?.category || '').trim());
    if (uncategorized.length) {
        groups.push({
            name: 'Uncategorized',
            uncategorized: true,
            items: uncategorized,
        });
    }

    return groups;
}
