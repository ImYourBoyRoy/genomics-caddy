import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Ask AI design guard (design round, 2026-12-19): the tab fills the viewport, the composer is pinned and
always visible, the history rail is collapsible, suggested questions are a responsive card grid, the
privacy disclosure is one calm line above the composer (technical context behind "Details"), messages
have a readable width, and the loading, error and no-model states exist. Source-level checks only.
*/

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = (name: string) => read(`../../styles/components/${name}.css`);

const panel = read('./AiAssistantPanel.svelte');
const chatWindow = read('./ChatWindow.svelte');
const welcome = read('./WelcomeChat.svelte');
const messages = read('./ChatMessages.svelte');
const input = read('./ChatInput.svelte');
const privacy = read('./ChatPrivacyLine.svelte');
const sidebar = read('./ChatSidebar.svelte');
const sendActions = read('../../utils/aiAssistantSendActions.ts');

const shellCss = css('ai-assistant-panel');
const windowCss = css('chat-window');
const welcomeCss = css('chat-welcome');
const messagesCss = css('chat-messages');
const sidebarCss = css('chat-sidebar');
const privacyCss = css('chat-privacy');
const allCss = { shellCss, windowCss, welcomeCss, messagesCss, sidebarCss, privacyCss };

function rule(sheet: string, selector: string): string {
  const start = sheet.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  const end = sheet.indexOf('\n}', start);
  return sheet.slice(start, end + 2);
}

describe('Ask AI fills the viewport and pins the composer', () => {
  it('lets the tab panel and the shell take the height the main column has left', () => {
    expect(shellCss).toContain('.tab-content:has(> .ai-consultation-container)');
    const shell = rule(shellCss, '.ai-consultation-container');
    expect(shell).toContain('flex: 1 1 0;');
    expect(shell).toContain('min-height: 0;');
    expect(shell).toContain('height: calc(100dvh - 15rem);'); // fallback where :has() is missing
    expect(shell).not.toContain('backdrop-filter');
  });

  it('scrolls only the message area; header and dock never shrink', () => {
    const box = rule(windowCss, '.ai-chat-area .chat-box');
    expect(box).toContain('flex: 1 1 0;');
    expect(box).toContain('min-height: 0;');
    expect(box).toContain('overflow-y: auto;');
    expect(rule(windowCss, '.ai-chat-area .chat-dock')).toContain('flex: none;');
    expect(rule(windowCss, '.ai-chat-area .chat-header')).toContain('flex: none;');
  });

  it('renders the privacy line and the composer in the dock, after (not inside) the scroll area', () => {
    const boxStart = chatWindow.indexOf('class="chat-box"');
    const boxEnd = chatWindow.indexOf('<!-- Pinned bottom dock');
    const dock = chatWindow.indexOf('<div class="chat-dock">');
    expect(boxEnd).toBeGreaterThan(boxStart);
    expect(dock).toBeGreaterThan(boxEnd);
    expect(chatWindow.slice(boxStart, boxEnd)).not.toContain('<ChatInput');
    expect(chatWindow.slice(dock)).toContain('<ChatPrivacyLine');
    expect(chatWindow.slice(dock).indexOf('<ChatInput')).toBeGreaterThan(chatWindow.slice(dock).indexOf('<ChatPrivacyLine'));
  });

  it('keeps Attach, Clear and a clear primary Ask button, and a Stop control while answering', () => {
    expect(input).toContain('aria-label="Attach an image"');
    expect(input).toContain('aria-label="Clear this chat"');
    expect(input).toContain('type="submit" class="btn chat-send-btn"');
    expect(input).toContain('aria-label="Stop generation"');
    const send = rule(windowCss, '.ai-chat-area .chat-controls .chat-send-btn');
    expect(send).toContain('var(--action-accent-bg)');
    expect(windowCss).toContain('min-height: 44px;');
  });

  it('is a size container so the question grid follows the column width', () => {
    expect(rule(windowCss, '.ai-chat-area')).toContain('container: ai-chat / inline-size;');
  });
});

describe('collapsible history rail', () => {
  it('is about 260px wide, collapsible, and starts collapsed in a narrow window', () => {
    expect(sidebarCss).toContain('--ai-rail-width, 260px');
    expect(sidebarCss).toContain('.history-sidebar.collapsed');
    expect(panel).toContain('window.innerWidth >= 1100');
    expect(chatWindow).toContain('aria-label="Toggle history sidebar"');
  });

  it('takes a collapsed rail out of the tab order and floats it over a narrow shell', () => {
    expect(sidebar).toContain('inert={!showHistorySidebar}');
    expect(shellCss).toContain('@container ai-shell (max-width: 760px)');
    expect(shellCss).toContain('position: absolute;');
  });

  it('labels consultations by date and time so same-titled entries differ', () => {
    expect(sidebar).toContain('consultationLabel(session)');
    expect(sidebar).toContain('{label.primary}');
    expect(sidebar).toContain('{label.secondary}');
  });
});

describe('suggested questions grid', () => {
  it('is 1 column by default, 2 at medium and 3 at wide column widths', () => {
    expect(rule(welcomeCss, '.welcome-prompt-grid')).toContain('grid-template-columns: minmax(0, 1fr);');
    expect(welcomeCss).toMatch(/@container ai-chat \(min-width: 700px\)[\s\S]*repeat\(2, minmax\(0, 1fr\)\)/);
    expect(welcomeCss).toMatch(/@container ai-chat \(min-width: 1040px\)[\s\S]*repeat\(3, minmax\(0, 1fr\)\)/);
  });

  it('keeps the icons and marks the first card as the start-here item', () => {
    expect(welcome).toContain('welcome-prompt-glyph');
    expect(welcome).toContain('class:welcome-prompt-card-first={i === 0}');
    expect(welcome).toContain('Start here');
    expect(welcome).toContain('Ask about your results');
  });
});

describe('one calm privacy line, technical context behind Details', () => {
  it('states the disclosure for every route and links to the model settings', () => {
    expect(privacy).toContain('Selected findings, including raw genotype calls, are sent there and leave this device.');
    expect(privacy).toContain('Your findings and raw calls stay here.');
    expect(privacy).toContain('Nothing is sent anywhere until you do.');
    expect(privacy).toContain('Change');
    expect(privacy).toContain('Using your ChatGPT plan.');
    expect(privacy).toContain('Manage usage');
  });

  it('hides the technical context line until Details is opened', () => {
    expect(privacy).toContain('aria-expanded={detailsOpen}');
    expect(privacy).toContain('aria-controls="chat-privacy-details"');
    expect(privacy).toContain('hidden={!detailsOpen || !contextDetails}');
    expect(chatWindow).toContain('contextDetails={contextBudgetNotice}');
    expect(chatWindow).not.toContain('context-budget-notice');
    expect(rule(privacyCss, '.chat-privacy-details[hidden]')).toContain('display: none;');
  });

  it('no longer uses the amber box, the welcome privacy block or the separate plan strip', () => {
    expect(welcome).not.toContain('welcome-privacy');
    expect(welcomeCss).not.toContain('status-warning');
    expect(chatWindow).not.toContain('chat-plan-strip');
    expect(privacyCss).not.toContain('status-warning');
  });
});

describe('messages and states', () => {
  it('keeps the message column readable (760px) and body text on the body size', () => {
    expect(rule(messagesCss, '.ai-chat-area .messages-list')).toContain('max-width: 760px;');
    expect(rule(messagesCss, '.ai-chat-area .message-body')).toContain('font-size: var(--ds-fs-body);');
    expect(rule(messagesCss, '.ai-chat-area .message-body')).toContain('line-height: var(--ds-lh-body);');
    expect(messagesCss).toContain('.ai-chat-area .message.user .message-body');
    expect(messagesCss).toContain('.ai-chat-area .message.assistant .message-body');
  });

  it('has designed loading, error and no-model states', () => {
    expect(welcome).toContain("modelState === 'loading'");
    expect(welcome).toContain('role="status"');
    expect(welcome).toContain('role="alert"');
    expect(welcome).toContain('No AI model is chosen yet');
    expect(welcome).toContain('Technical detail');
    expect(chatWindow).toContain('modelsLoading');
    expect(panel).toContain('modelsLoading={isScanning}');
    expect(panel).toContain('modelError={scanError}');
    expect(messages).toContain('Getting your answer ready');
    expect(messages).toContain('class="message-error" role="alert"');
  });

  it('recognises the connection-error text the send path writes', () => {
    expect(sendActions).toContain('Error connecting to AI:');
    expect(messages).toContain('const CONNECTION_ERROR_PREFIX = "Error connecting to AI:";');
  });
});

describe('type scale and theme tokens', () => {
  it('uses only design-token font sizes in the Ask AI sheets', () => {
    for (const [name, sheet] of Object.entries(allCss)) {
      for (const match of sheet.matchAll(/font-size:\s*([^;]+);/g)) {
        expect(match[1], `${name}: ${match[0]}`).toMatch(/^var\(--ds-fs-(display|title|heading|card-title|lead|body|small|label)\)$/);
      }
    }
  });

  it('reserves the 12px label size for short uppercase labels', () => {
    for (const [name, sheet] of Object.entries(allCss)) {
      for (const block of sheet.split('}')) {
        if (block.includes('font-size: var(--ds-fs-label)')) {
          expect(block, `${name}: ${block.trim().slice(0, 60)}`).toContain('text-transform: uppercase');
        }
      }
    }
  });

  it('uses theme variables only: no raw colours and no gradient decoration', () => {
    for (const [name, sheet] of Object.entries(allCss)) {
      const noComments = sheet.replace(/\/\*[\s\S]*?\*\//g, '');
      expect(noComments, name).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
      if (name !== 'sidebarCss') expect(noComments, name).not.toMatch(/gradient\(/);
    }
  });

  it('respects reduced motion', () => {
    expect(welcomeCss).toContain('prefers-reduced-motion: reduce');
    expect(messagesCss).toContain('prefers-reduced-motion: reduce');
    expect(sidebarCss).toContain('prefers-reduced-motion: reduce');
    expect(windowCss).toContain('prefers-reduced-motion: reduce');
  });
});
