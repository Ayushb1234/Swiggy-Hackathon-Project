import { apiRequest } from './api';

export type GemStatus =
  | 'submitted'
  | 'under_review'
  | 'community_verified'
  | 'contact_pending'
  | 'partner_onboarding'
  | 'listed_on_swiggy'
  | 'not_proceeding';

export type GemSuggestion = {
  id: string;
  name: string;
  slug: string;
  description: string;
  address: string;
  locality: string;
  cuisines: string[];
  popularDishes: string[];
  priceMin: number;
  priceMax: number;
  mapsUrl: string;
  whyStudentsLove: string;
  imageUrl: string;
  college: string;
  campusLocation: string;
  status: GemStatus;
  supportCount: number;
  wouldOrderCount: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
};

export type GemComment = { id: string; authorName: string; text: string; createdAt: string };
export type GemSubmission = {
  name: string;
  description: string;
  address: string;
  locality: string;
  contactPhone: string;
  cuisines: string[];
  popularDishes: string[];
  priceMin: number;
  priceMax: number;
  mapsUrl: string;
  whyStudentsLove: string;
  imageUrl: string;
};

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export async function getGems(filters: { q?: string; locality?: string; college?: string; campusLocation?: string } = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const queryString = params.toString();
  const suffix = queryString ? `?${queryString}` : '';
  return apiRequest<{ suggestions: GemSuggestion[]; dataMode: string }>(`/gems${suffix}`);
}

export async function getGem(id: string) {
  return apiRequest<{ suggestion: GemSuggestion }>(`/gems/${encodeURIComponent(id)}`);
}

export async function submitGem(token: string, data: GemSubmission) {
  return apiRequest<{ message: string; suggestion: GemSuggestion }>('/gems', { method: 'POST', token, body: data });
}

export async function getMyGemVotes(token: string, id: string) {
  return apiRequest<{ votes: Array<'support' | 'would_order'> }>(`/gems/${encodeURIComponent(id)}/my-votes`, { token });
}

export async function voteForGem(token: string, id: string, voteType: 'support' | 'would_order') {
  return apiRequest<{ active: boolean; supportCount: number; wouldOrderCount: number }>(`/gems/${encodeURIComponent(id)}/vote`, {
    method: 'POST', token, body: { voteType },
  });
}

export async function getGemComments(id: string) {
  return apiRequest<{ comments: GemComment[] }>(`/gems/${encodeURIComponent(id)}/comments`);
}

export async function addGemComment(token: string, id: string, text: string) {
  return apiRequest<{ comment: GemComment }>(`/gems/${encodeURIComponent(id)}/comments`, { method: 'POST', token, body: { text } });
}

export async function removeGemComment(token: string, id: string, commentId: string) {
  return apiRequest<{ message: string }>(`/gems/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE', token });
}

export type AdminGem = GemSuggestion & {
  contactPhone: string;
  reviewNote: string;
  submittedBy: { fullName: string; email: string } | null;
};

export async function getAdminGems(token: string, status = '') {
  const suffix = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest<{ suggestions: AdminGem[] }>(`/gems/admin/suggestions${suffix}`, { token });
}

export type AdminGemComment = {
  id: string;
  text: string;
  authorName: string;
  isHidden: boolean;
  createdAt: string;
  suggestionId: string;
  restaurantName: string;
  locality: string;
};

export async function getAdminGemComments(token: string, hidden = false) {
  return apiRequest<{ comments: AdminGemComment[] }>(`/gems/admin/comments?hidden=${hidden}`, { token });
}

export async function moderateGemComment(token: string, id: string, isHidden: boolean) {
  return apiRequest<{ message: string; isHidden: boolean }>(`/gems/admin/comments/${encodeURIComponent(id)}`, {
    method: 'PATCH', token, body: { isHidden },
  });
}

export async function updateGemStatus(token: string, id: string, status: GemStatus, reviewNote: string) {
  return apiRequest<{ message: string; status: GemStatus }>(`/gems/admin/suggestions/${encodeURIComponent(id)}/status`, {
    method: 'PATCH', token, body: { status, reviewNote },
  });
}

export async function downloadGemExport(token: string) {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/gems/admin/export.csv`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new Error('Cannot reach CampusLoop API. Check that the backend is running.');
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.message || `Export failed (${response.status}).`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'campusloop-local-gems-leads.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
