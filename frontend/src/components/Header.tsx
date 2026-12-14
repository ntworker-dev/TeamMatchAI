import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import { Box, Button, Chip, Tooltip, Typography } from '@mui/material';
import type { PaletteMode } from '@mui/material';

interface HeaderProps {
  mode: PaletteMode;
  selectedCount: number;
  totalRoles: number;
  teamCompatibility: number;
  onToggleTheme: () => void;
  onResetChat: () => void;
  onOpenTeamDrawer: () => void;
}

export function Header({
  mode,
  selectedCount,
  totalRoles,
  teamCompatibility,
  onToggleTheme,
  onResetChat,
  onOpenTeamDrawer,
}: HeaderProps) {
  const isDark = mode === 'dark';

  return (
    <Box
      component="header"
      sx={{
        height: 60,
        px: { xs: 2, md: 3 },
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        bgcolor: isDark ? '#000000' : '#FFFFFF',
        borderBottom: '1px solid',
        borderColor: 'divider',
        flexShrink: 0,
      }}
    >
      {/* Логотип в стиле JetBrains */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Box
          sx={{
            width: 30,
            height: 30,
            borderRadius: '7px',
            p: '2px',
            background: 'linear-gradient(135deg, #FF318C 0%, #7F52FF 55%, #FDB60D 100%)',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Box
            sx={{
              width: '100%',
              height: '100%',
              borderRadius: '5px',
              bgcolor: '#000000',
              color: '#FFFFFF',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              p: '3px 4px',
              fontSize: 10,
              fontWeight: 800,
              lineHeight: 1,
              letterSpacing: '-0.04em',
            }}
          >
            <span>TM</span>
            <Box sx={{ width: 9, height: 1.5, bgcolor: '#FFFFFF' }} />
          </Box>
        </Box>

        <Typography
          variant="subtitle1"
          sx={{
            fontWeight: 700,
            letterSpacing: '-0.03em',
            fontSize: 16,
          }}
        >
          TeamMatchAI
        </Typography>

        {selectedCount > 0 && (
          <Chip
            size="small"
            label={`Совместимость: ${teamCompatibility}%`}
            sx={{
              ml: 1,
              height: 25,
              fontSize: 12,
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
              borderRadius: 999,
              bgcolor: isDark ? 'rgba(127, 82, 255, 0.16)' : 'rgba(127, 82, 255, 0.1)',
              color: isDark ? '#C4B5FD' : '#6B57FF',
              border: '1px solid rgba(127, 82, 255, 0.35)',
              display: { xs: 'none', sm: 'inline-flex' },
            }}
          />
        )}
      </Box>

      {/* Действия + Тумблер темы */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Button
          size="small"
          variant={selectedCount > 0 ? 'contained' : 'outlined'}
          color={selectedCount > 0 ? 'primary' : 'inherit'}
          startIcon={<GroupsOutlinedIcon fontSize="small" />}
          onClick={onOpenTeamDrawer}
          sx={{ fontVariantNumeric: 'tabular-nums', px: 2 }}
        >
          Команда
          {totalRoles > 0
            ? `: ${selectedCount}/${totalRoles}`
            : selectedCount > 0
              ? `: ${selectedCount}`
              : ''}
        </Button>

        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<RestartAltOutlinedIcon fontSize="small" />}
          onClick={onResetChat}
          sx={{ px: 1.75 }}
        >
          Новый чат
        </Button>

        {/* Тумблер переключения темы */}
        <Tooltip title={isDark ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}>
          <Box
            role="switch"
            aria-checked={isDark}
            tabIndex={0}
            onClick={onToggleTheme}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleTheme();
              }
            }}
            sx={{
              position: 'relative',
              width: 56,
              height: 30,
              borderRadius: 999,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              px: '6px',
              bgcolor: isDark ? '#1D1D22' : '#E4E4E7',
              border: '1px solid',
              borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)',
              transition: 'background-color 0.25s, border-color 0.25s',
              '&:hover': {
                borderColor: 'secondary.main',
              },
            }}
          >
            <LightModeOutlinedIcon
              sx={{
                fontSize: 14,
                color: isDark ? 'rgba(255,255,255,0.35)' : '#FFFFFF',
                zIndex: 2,
                transition: 'color 0.25s',
              }}
            />
            <DarkModeOutlinedIcon
              sx={{
                fontSize: 14,
                color: isDark ? '#000000' : 'rgba(0,0,0,0.4)',
                zIndex: 2,
                transition: 'color 0.25s',
              }}
            />
            {/* Ползунок тумблера */}
            <Box
              sx={{
                position: 'absolute',
                top: 3,
                left: 3,
                width: 22,
                height: 22,
                borderRadius: '50%',
                bgcolor: isDark ? '#FFFFFF' : '#09090B',
                transform: isDark ? 'translateX(26px)' : 'translateX(0px)',
                transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.25s',
                boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
                zIndex: 1,
              }}
            />
          </Box>
        </Tooltip>
      </Box>
    </Box>
  );
}