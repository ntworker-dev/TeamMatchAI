import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import PersonSearchOutlinedIcon from '@mui/icons-material/PersonSearchOutlined';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  TextField,
  Typography,
} from '@mui/material';

import type { ChatMessage, RoleSearchSpec } from '../types/api';
import { MarkdownMessage } from './MarkdownMessage';

const QUICK_PROMPTS = [
  'Нужна команда на удалёнку: Backend на Python (FastAPI, SQL, Docker, от 3 лет), Frontend на React + TypeScript и UI/UX дизайнер.',
  'Собираем MVP мобильного сервиса: Mobile Developer (iOS/Android), Backend-разработчик и QA-инженер.',
  'Нужны Data Scientist (Python, ML), DevOps-инженер (Docker, Linux) и UX-дизайнер с опытом от 2 лет.',
];

interface ChatPanelProps {
  messages: ChatMessage[];
  roles: RoleSearchSpec[];
  readyForSearch: boolean;
  sending: boolean;
  searching: boolean;
  error: string | null;
  onSend: (prompt: string) => void;
  onSearch: () => void;
}

export function ChatPanel({
  messages,
  roles,
  readyForSearch,
  sending,
  searching,
  error,
  onSend,
  onSearch,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    onSend(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <Paper
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
        borderRadius: '18px',
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Box
        sx={{
          px: 2.5,
          py: 1.75,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Диалог с агентом
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Опишите задачи, роли, стек и формат работы
        </Typography>
      </Box>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          px: 2.25,
          py: 2,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.75,
        }}
      >
        {messages.length === 0 && !sending && (
          <Box sx={{ my: 'auto', py: 1 }}>
            <Typography variant="subtitle1" sx={{ mb: 0.75, fontWeight: 700 }}>
              Опишите ваш проект
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Агент поможет сформулировать состав команды и подготовит параметры поиска по каждой роли.
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {QUICK_PROMPTS.map((sample) => (
                <Paper
                  key={sample}
                  variant="outlined"
                  onClick={() => setInput(sample)}
                  sx={(theme) => ({
                    p: 1.5,
                    cursor: 'pointer',
                    fontSize: 13,
                    lineHeight: 1.5,
                    borderRadius: '12px',
                    color: 'text.secondary',
                    bgcolor: theme.palette.mode === 'dark' ? '#1E1E22' : '#F8F8FA',
                    borderColor: 'divider',
                    transition:
                      'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.18s, color 0.18s',
                    '&:hover': {
                      transform: 'translateX(4px)',
                      borderColor: 'secondary.main',
                      color: 'text.primary',
                    },
                  })}
                >
                  {sample}
                </Paper>
              ))}
            </Box>
          </Box>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <Box
              key={msg.id}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: isUser ? 'flex-end' : 'flex-start',
                animation: 'tmFadeUp 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ mb: 0.4, px: 0.75, fontSize: 11 }}
              >
                {isUser ? 'Вы' : 'Агент'}
              </Typography>
              <Box
                sx={(theme) => {
                  const isDark = theme.palette.mode === 'dark';
                  return {
                    maxWidth: '92%',
                    px: 1.85,
                    py: 1.35,
                    borderRadius: isUser
                      ? '16px 16px 4px 16px'
                      : '16px 16px 16px 4px',
                    fontSize: 13.75,
                    lineHeight: 1.55,
                    wordBreak: 'break-word',
                    bgcolor: isUser
                      ? isDark
                        ? '#2A2A30'
                        : '#09090B'
                      : isDark
                        ? '#0E0E10'
                        : '#F4F4F6',
                    color: isUser ? '#FFFFFF' : 'text.primary',
                    border: '1px solid',
                    borderColor: isUser
                      ? isDark
                        ? 'rgba(255,255,255,0.16)'
                        : '#09090B'
                      : 'divider',
                  };
                }}
              >
                {isUser ? (
                  <Box sx={{ whiteSpace: 'pre-wrap' }}>{msg.content}</Box>
                ) : (
                  <MarkdownMessage content={msg.content} />
                )}
              </Box>
            </Box>
          );
        })}

        {sending && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.5 }}>
            <CircularProgress size={16} color="secondary" />
            <Typography variant="caption" color="text.secondary">
              Агент анализирует требования...
            </Typography>
          </Box>
        )}

        {error && (
          <Alert severity="error" variant="outlined" sx={{ fontSize: 13, borderRadius: '12px' }}>
            {error}
          </Alert>
        )}

        <div ref={bottomRef} />
      </Box>

      {roles.length > 0 && (
        <Box
          sx={(theme) => ({
            px: 2.25,
            py: 1.75,
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: theme.palette.mode === 'dark' ? '#0E0E10' : '#F8F8FA',
            minWidth: 0,
          })}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              mb: 1.25,
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
              Выделенные роли ({roles.length})
            </Typography>
            <Chip
              size="small"
              label={readyForSearch ? 'Готово к подбору' : 'Черновик'}
              sx={{
                height: 20,
                fontSize: 11,
                borderRadius: 999,
                bgcolor: readyForSearch
                  ? 'rgba(33, 215, 137, 0.14)'
                  : 'rgba(255, 255, 255, 0.07)',
                color: readyForSearch ? 'success.main' : 'text.secondary',
              }}
            />
          </Box>

          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 0.75,
              mb: 1.5,
              minWidth: 0,
            }}
          >
            {roles.map((role) => (
              <Chip
                key={role.role_title}
                label={role.role_title}
                size="small"
                variant="outlined"
                sx={{
                  fontSize: 12,
                  height: 26,
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              />
            ))}
          </Box>

          <Button
            fullWidth
            variant="contained"
            color="primary"
            disabled={searching || sending}
            onClick={onSearch}
            startIcon={
              searching ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <PersonSearchOutlinedIcon fontSize="small" />
              )
            }
            sx={{ py: 1 }}
          >
            {searching ? 'Подбираем кандидатов...' : 'Подобрать кандидатов'}
          </Button>
        </Box>
      )}

      <Box
        sx={{
          p: 2,
          borderTop: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'flex-end',
          gap: 1,
        }}
      >
        <TextField
          fullWidth
          multiline
          maxRows={4}
          size="small"
          placeholder="Опишите проект или уточните требования..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={sending}
        />
        <IconButton
          onClick={handleSubmit}
          disabled={!input.trim() || sending}
          sx={(theme) => {
            const isDark = theme.palette.mode === 'dark';
            return {
              bgcolor: isDark ? '#FFFFFF' : '#000000',
              color: isDark ? '#000000' : '#FFFFFF',
              borderRadius: 999,
              width: 40,
              height: 40,
              flexShrink: 0,
              transition: 'transform 0.18s, opacity 0.18s',
              '&:hover': {
                bgcolor: isDark ? '#E4E4E7' : '#27272A',
                transform: 'translateY(-1px)',
              },
              '&.Mui-disabled': {
                bgcolor: 'action.disabledBackground',
                color: 'action.disabled',
              },
            };
          }}
        >
          <SendRoundedIcon fontSize="small" />
        </IconButton>
      </Box>
    </Paper>
  );
}