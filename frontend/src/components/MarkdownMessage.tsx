import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';

interface MarkdownMessageProps {
  content: string;
}

function renderInline(text: string): ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <Box
          key={idx}
          component="strong"
          sx={{ fontWeight: 700, color: 'text.primary' }}
        >
          {part.slice(2, -2)}
        </Box>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <Box
          key={idx}
          component="code"
          sx={(theme) => ({
            px: 0.7,
            py: 0.12,
            mx: 0.15,
            borderRadius: '6px',
            fontSize: '0.88em',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            bgcolor:
              theme.palette.mode === 'dark'
                ? 'rgba(127, 82, 255, 0.14)'
                : 'rgba(127, 82, 255, 0.1)',
            border: '1px solid rgba(127, 82, 255, 0.28)',
            color: theme.palette.mode === 'dark' ? '#DDD6FE' : '#5B21B6',
          })}
        >
          {part.slice(1, -1)}
        </Box>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <Typography
          key={`h-${i}`}
          variant="subtitle2"
          sx={{ mt: blocks.length ? 1.25 : 0, mb: 0.5, fontWeight: 700 }}
        >
          {renderInline(headingMatch[2])}
        </Typography>
      );
      i += 1;
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <Box
          key={`ul-${i}`}
          component="ul"
          sx={{
            m: 0,
            my: 0.65,
            pl: 2.25,
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5,
          }}
        >
          {items.map((item, idx) => (
            <Box
              key={idx}
              component="li"
              sx={{
                fontSize: 13.75,
                lineHeight: 1.55,
                '&::marker': { color: 'secondary.main' },
              }}
            >
              {renderInline(item)}
            </Box>
          ))}
        </Box>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <Box
          key={`ol-${i}`}
          component="ol"
          sx={{
            m: 0,
            my: 0.65,
            pl: 2.5,
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5,
          }}
        >
          {items.map((item, idx) => (
            <Box
              key={idx}
              component="li"
              sx={{
                fontSize: 13.75,
                lineHeight: 1.55,
                '&::marker': { color: 'secondary.main', fontWeight: 600 },
              }}
            >
              {renderInline(item)}
            </Box>
          ))}
        </Box>
      );
      continue;
    }

    blocks.push(
      <Typography
        key={`p-${i}`}
        sx={{
          fontSize: 13.75,
          lineHeight: 1.6,
          mt: blocks.length ? 0.75 : 0,
        }}
      >
        {renderInline(trimmed)}
      </Typography>
    );
    i += 1;
  }

  return <Box>{blocks}</Box>;
}