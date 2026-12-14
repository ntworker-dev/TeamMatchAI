export interface RoleSearchSpec {
  role_title: string;
  hh_query: string;
  english_positions: string[];
  skills: string[];
  min_experience_years: number | null;
  max_experience_years: number | null;
  hh_experience: 'noExperience' | 'between1And3' | 'between3And6' | 'moreThan6' | null;
  remote: boolean | null;
  location: string | null;
  max_salary: number | null;
}

export interface ChatResponse {
  session_id: string;
  prompt: string;
  reply: string;
  ready_for_search: boolean;
  roles: RoleSearchSpec[];
  history_length: number;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface CandidateCardData {
  id: string;
  full_name: string;
  position: string;
  experience_years: number | null;
  location: string | null;
  work_modes: string[];
  salary: string | null;
  skills: string[];
  matched_skills: string[];
  match_score: number | null;
  about: string | null;
  contacts: Record<string, string | null>;
  source_url: string | null;
}

export interface RoleCandidatesResult {
  role_title: string;
  query_used: RoleSearchSpec;
  found_total: number;
  candidates: CandidateCardData[];
}

export interface TeamSearchResponse {
  session_id: string;
  mode: 'test' | 'real';
  roles_count: number;
  results: RoleCandidatesResult[];
}