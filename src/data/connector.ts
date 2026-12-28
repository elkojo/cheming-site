// AI Connector page: what is public, and the setup steps per AI app (from the apps' own help pages, read 2026-12-23).
export interface Setup {
  /** plans and limits, in a few words */
  who: string;
  steps: string[];
  /** page in the app's own directory: the first way, no address to paste; `steps` is then the second way */
  directory?: { url: string; steps: string[] };
  /** command to copy; {address} is replaced */
  command?: string;
  /** seen working by us with the published connector or skill; only these are shown once the page is live */
  tested: boolean;
}
export interface AiApp { name: string; help: string; connector?: Setup; skill?: Setup }

export const connector = {
  /** false: the page is built for review only: not in the menu, sitemap or llms.txt, and search engines are told to skip it */
  live: true,
  /** published by .github/workflows/deploy.yml */
  address: 'https://mcp.cheming.site/mcp',
  skillFile: 'cheming-skill.zip',
  apps: [
    { name: 'Claude', help: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
      connector: { who: 'All plans; the free plan has room for one custom connector.', tested: true,
        directory: { url: 'https://claude.ai/directory/connectors/cheming-site', steps: ['If you added Cheming.Site by its address before, remove that connector first.', 'Open the page of Cheming.Site in the Claude directory and click “Add”.', 'In a new chat, write “use Cheming.Site” with your question.'] },
        steps: ['Open claude.ai/customize/connectors.', 'Click “+ Add”, then “Add custom connector”, and paste the address.', 'Under “Sign-in method” choose “No sign-in”, then click “Add”.', 'In a chat, click “+”, then “Connectors”, and switch it on.'] },
      skill: { who: 'All plans.', tested: false,
        steps: ['In Settings, Capabilities, switch on “Code execution and file creation”.', 'Open claude.ai/plugins, click “Add”, then “Upload plugin”, and choose the file.', 'Switch the skill on in your list.'] } },
    { name: 'ChatGPT', help: 'https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt',
      connector: { who: 'Tested with the Go plan. In Business, Enterprise and Edu your administrator may have to add it.', tested: true,
        steps: ['Open “Plugins”, click the plus button, then “Add custom MCP server”.', 'Enter the name Cheming.Site and paste the address.', 'ChatGPT may preselect “OAuth” as the sign-in. Remove it: the connector needs no sign-in.', 'Confirm the notice and click “Create as a plugin”.', 'In a new chat, type @ and choose it.'] },
      skill: { who: 'Business, Enterprise, Healthcare and Edu.', tested: false,
        steps: ['Open “Plugins”, then the “Skills” tab.', 'Click “Add”, then “Upload from your computer”, and choose the file.'] } },
    { name: 'Gemini', help: 'https://support.google.com/gemini/answer/17209137?hl=en',
      connector: { who: 'Personal accounts of adults in the US, in English. Set up on the web; it then works in the mobile app too.', tested: false,
        steps: ['On gemini.google.com, open “Settings”, then “Connected Apps”.', 'Click “Add a custom app” and paste the address.', 'Click “Next” and follow the instructions.'] },
      skill: { who: 'Adults, signed in.', tested: false,
        steps: ['On gemini.google.com, open “Customize”, then “Skills”.', 'Click “Create”, then “Upload”, and choose the file.', 'Check it and click “Create”.'] } },
    { name: 'Codex', help: 'https://learn.chatgpt.com/docs/extend/mcp',
      connector: { who: 'Command line.', tested: false, steps: ['Run this command:'], command: 'codex mcp add cheming --url {address}' },
      skill: { who: 'Command line; needs Node.js.', tested: false, steps: ['Unpack the file into the folder .agents/skills in your home folder.'] } },
    { name: 'Claude Code', help: 'https://code.claude.com/docs/en/mcp',
      connector: { who: 'Command line.', tested: false, steps: ['Run this command:'], command: 'claude mcp add --transport http --scope user cheming {address}' },
      skill: { who: 'Command line; needs Node.js.', tested: false, steps: ['Unpack the file into the folder .claude/skills in your home folder.'] } },
    { name: 'Hermes', help: 'https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp',
      connector: { who: 'Command line.', tested: false, steps: ['Run this command:'], command: 'hermes mcp add cheming --url {address}' },
      skill: { who: 'Command line; needs Node.js.', tested: false, steps: ['Unpack the file into the folder .hermes/skills in your home folder.'] } },
  ] as AiApp[],
};
