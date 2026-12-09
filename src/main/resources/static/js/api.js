/**
 * REST client for the Spring Boot AR Human Anatomy Viewer backend.
 */

const FALLBACK_HEALTH = {
    status: 'OFFLINE',
    applicationName: 'AR Human Anatomy Viewer',
    version: '1.0.0'
};

export async function fetchHealth() {
    try {
        const res = await fetch('/api/health', { cache: 'no-store' });
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        return await res.json();
    } catch (err) {
        console.warn('Backend health check failed:', err);
        return FALLBACK_HEALTH;
    }
}

export async function fetchBones({ category = '', query = '' } = {}) {
    const params = new URLSearchParams();
    if (category && category !== 'all') {
        params.set('category', category);
    }
    if (query) {
        params.set('q', query);
    }
    const qs = params.toString();
    const url = qs ? `/api/anatomy/bones?${qs}` : '/api/anatomy/bones';

    const res = await fetch(url);
    if (!res.ok) {
        throw new Error(`Failed to fetch bones: HTTP ${res.status}`);
    }
    return await res.json();
}

export async function fetchBoneById(id) {
    const res = await fetch(`/api/anatomy/bones/${encodeURIComponent(id)}`);
    if (!res.ok) {
        throw new Error(`Bone '${id}' not found: HTTP ${res.status}`);
    }
    return await res.json();
}
