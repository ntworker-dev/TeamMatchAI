import { useEffect, useMemo, useState } from 'react';
import { Box, CssBaseline, ThemeProvider } from '@mui/material';
import type { PaletteMode } from '@mui/material';

import {
  clearChatHistory,
  fetchChatHistory,
  fetchSavedSpec,
  searchCandidates,
  sendChatMessage,
} from './api/client';
import { CandidatesPanel } from './components/CandidatesPanel';
import { ChatPanel } from './components/ChatPanel';
import { Header } from './components/Header';
import { TeamSummaryDrawer } from './components/TeamSummaryDrawer';
import { buildTheme } from './theme';
import type {
  CandidateCardData,
  ChatMessage,
  RoleSearchSpec,
  TeamSearchResponse,
} from './types/api';
import { computeTeamCompatibility } from './utils/teamMetrics';

const SESSION_KEY = 'teammatch_session_id';
const THEME_KEY = 'teammatch_theme_mode';

function getOrCreateSessionId(): string {
  const existing = localStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const fresh = `s_${Date.now().toString(36)}`;
  localStorage.setItem(SESSION_KEY, fresh);
  return fresh;
}

function getInitialTheme(): PaletteMode {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'dark';
}

export default function App() {
  const [mode, setMode] = useState<PaletteMode>(getInitialTheme);
  const [sessionId, setSessionId] = useState<string>(getOrCreateSessionId);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [roles, setRoles] = useState<RoleSearchSpec[]>([]);
  const [readyForSearch, setReadyForSearch] = useState(false);

  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [searchResult, setSearchResult] = useState<TeamSearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedByRole, setSelectedByRole] = useState<Record<string, CandidateCardData>>({});
  const [rightView, setRightView] = useState<'candidates' | 'mindmap'>('candidates');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const theme = useMemo(() => buildTheme(mode), [mode]);
  const teamMetrics = useMemo(
    () => computeTeamCompatibility(roles, selectedByRole),
    [roles, selectedByRole]
  );

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const [history, savedRoles] = await Promise.all([
          fetchChatHistory(sessionId),
          fetchSavedSpec(sessionId),
        ]);
        if (!active) return;
        setMessages(history);
        setRoles(savedRoles);
        setReadyForSearch(savedRoles.length > 0);
      } catch {
        // Не блокируем интерфейс при старте
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [sessionId]);

  const handleToggleTheme = () => {
    setMode((prev) => {
      const next: PaletteMode = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem(THEME_KEY, next);
      return next;
    });
  };

  const handleSend = async (prompt: string) => {
    setChatError(null);
    setSending(true);

    const optimisticMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: prompt,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const res = await sendChatMessage(prompt, sessionId);
      const replyMsg: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: res.reply,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, replyMsg]);

      if (res.roles.length > 0) {
        setRoles(res.roles);
      }
      setReadyForSearch(res.ready_for_search);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
      setChatError(err instanceof Error ? err.message : 'Не удалось отправить сообщение');
    } finally {
      setSending(false);
    }
  };

  const handleSearch = async () => {
    setSearchError(null);
    setSearching(true);
    setRightView('candidates');
    try {
      const result = await searchCandidates(sessionId);
      setSearchResult(result);
      setSelectedByRole({});
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Ошибка поиска кандидатов');
    } finally {
      setSearching(false);
    }
  };

  const handleResetChat = async () => {
    setChatError(null);
    setSearchError(null);
    try {
      await clearChatHistory(sessionId);
    } catch {
      // ignore
    }
    const fresh = `s_${Date.now().toString(36)}`;
    localStorage.setItem(SESSION_KEY, fresh);
    setSessionId(fresh);
    setMessages([]);
    setRoles([]);
    setReadyForSearch(false);
    setSearchResult(null);
    setSelectedByRole({});
    setRightView('candidates');
  };

  const handleToggleCandidate = (roleTitle: string, candidate: CandidateCardData) => {
    setSelectedByRole((prev) => {
      if (prev[roleTitle]?.id === candidate.id) {
        const next = { ...prev };
        delete next[roleTitle];
        return next;
      }
      return { ...prev, [roleTitle]: candidate };
    });
  };

  const handleReplaceCandidate = (roleTitle: string, candidate: CandidateCardData) => {
    setSelectedByRole((prev) => ({
      ...prev,
      [roleTitle]: candidate,
    }));
  };

  const handleRemoveRole = (roleTitle: string) => {
    setSelectedByRole((prev) => {
      const next = { ...prev };
      delete next[roleTitle];
      return next;
    });
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          overflow: 'hidden',
          bgcolor: 'background.default',
        }}
      >
        <Header
          mode={mode}
          selectedCount={teamMetrics.selectedCount}
          totalRoles={teamMetrics.totalRoles}
          teamCompatibility={teamMetrics.overallScore}
          onToggleTheme={handleToggleTheme}
          onResetChat={handleResetChat}
          onOpenTeamDrawer={() => setDrawerOpen(true)}
        />

        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            p: { xs: 1.25, md: 1.75 },
            display: 'grid',
            gap: { xs: 1.25, md: 1.75 },
            gridTemplateColumns: { xs: '1fr', lg: '420px minmax(0, 1fr)' },
            gridTemplateRows: { xs: 'minmax(420px, 50vh) 1fr', lg: 'minmax(0, 1fr)' },
          }}
        >
          <ChatPanel
            messages={messages}
            roles={roles}
            readyForSearch={readyForSearch}
            sending={sending}
            searching={searching}
            error={chatError}
            onSend={handleSend}
            onSearch={handleSearch}
          />

          <CandidatesPanel
            searchResult={searchResult}
            searching={searching}
            error={searchError}
            selectedByRole={selectedByRole}
            teamMetrics={teamMetrics}
            activeView={rightView}
            onChangeView={setRightView}
            onToggleCandidate={handleToggleCandidate}
            onReplaceCandidate={handleReplaceCandidate}
            onRemoveRole={handleRemoveRole}
          />
        </Box>

        <TeamSummaryDrawer
          open={drawerOpen}
          roles={roles}
          selectedByRole={selectedByRole}
          metrics={teamMetrics}
          onClose={() => setDrawerOpen(false)}
          onRemoveRole={handleRemoveRole}
          onOpenMindMap={() => setRightView('mindmap')}
        />
      </Box>
    </ThemeProvider>
  );
}