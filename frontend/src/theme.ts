import { createTheme } from '@mui/material/styles';
import type { PaletteMode } from '@mui/material';

export function buildTheme(mode: PaletteMode) {
  const isDark = mode === 'dark';

  const border = isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(0, 0, 0, 0.12)';
  const subtleBg = isDark ? '#121214' : '#F4F4F6';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? '#FFFFFF' : '#000000',
        contrastText: isDark ? '#000000' : '#FFFFFF',
      },
      secondary: {
        main: '#7F52FF',
        light: '#A180FF',
        dark: '#6B57FF',
      },
      success: {
        main: isDark ? '#21D789' : '#059669',
      },
      warning: {
        main: isDark ? '#FDB60D' : '#D97706',
      },
      background: {
        default: isDark ? '#000000' : '#F5F5F7',
        paper: isDark ? '#161618' : '#FFFFFF',
      },
      text: {
        primary: isDark ? '#FFFFFF' : '#09090B',
        secondary: isDark ? 'rgba(255, 255, 255, 0.62)' : 'rgba(9, 9, 11, 0.62)',
      },
      divider: border,
    },
    shape: {
      borderRadius: 14,
    },
    typography: {
      fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      h6: {
        fontWeight: 700,
        letterSpacing: '-0.03em',
      },
      subtitle1: {
        fontWeight: 600,
        letterSpacing: '-0.02em',
      },
      subtitle2: {
        fontWeight: 600,
        letterSpacing: '-0.015em',
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
        letterSpacing: '-0.01em',
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          '@keyframes tmFadeUp': {
            from: { opacity: 0, transform: 'translateY(8px)' },
            to: { opacity: 1, transform: 'translateY(0)' },
          },
          '@keyframes tmDashFlow': {
            from: { strokeDashoffset: 32 },
            to: { strokeDashoffset: 0 },
          },
          body: {
            margin: 0,
            WebkitFontSmoothing: 'antialiased',
            backgroundColor: isDark ? '#000000' : '#F5F5F7',
          },
          '*::-webkit-scrollbar': {
            width: 6,
            height: 6,
          },
          '*::-webkit-scrollbar-track': {
            background: 'transparent',
          },
          '*::-webkit-scrollbar-thumb': {
            backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)',
            borderRadius: 999,
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 999,
            transition:
              'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.18s, border-color 0.18s, box-shadow 0.2s',
            '&:hover': {
              transform: 'translateY(-1px)',
            },
            '&:active': {
              transform: 'scale(0.98)',
            },
            '&.MuiButton-contained.MuiButton-colorPrimary': {
              backgroundColor: isDark ? '#FFFFFF' : '#000000',
              color: isDark ? '#000000' : '#FFFFFF',
              '&:hover': {
                backgroundColor: isDark ? '#E8E8EC' : '#222226',
                boxShadow: isDark
                  ? '0 6px 22px rgba(255, 255, 255, 0.16)'
                  : '0 6px 18px rgba(0, 0, 0, 0.18)',
              },
            },
            '&.MuiButton-contained.MuiButton-colorSecondary': {
              backgroundColor: '#7F52FF',
              color: '#FFFFFF',
              '&:hover': {
                backgroundColor: '#6B57FF',
                boxShadow: '0 6px 24px rgba(127, 82, 255, 0.38)',
              },
            },
          },
          outlined: {
            borderColor: border,
            '&:hover': {
              borderColor: isDark ? 'rgba(255,255,255,0.34)' : 'rgba(0,0,0,0.34)',
              backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 500,
            borderRadius: 8,
            maxWidth: '100%',
            transition: 'background-color 0.16s, border-color 0.16s',
          },
          label: {
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 14,
            backgroundColor: subtleBg,
            transition: 'border-color 0.18s, box-shadow 0.18s',
            '& fieldset': {
              borderColor: border,
            },
            '&:hover fieldset': {
              borderColor: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.28)',
            },
            '&.Mui-focused fieldset': {
              borderColor: '#7F52FF !important',
            },
            '&.Mui-focused': {
              boxShadow: '0 0 0 3px rgba(127, 82, 255, 0.2)',
            },
          },
        },
      },
    },
  });
}