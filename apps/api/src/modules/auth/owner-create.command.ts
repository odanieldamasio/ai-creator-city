import { connectForCommand, runCommand } from '../../cli/database.js';
import { createPrompter } from '../../cli/prompt.js';
import { createOwner } from './owner-accounts.js';

/**
 * `pnpm --filter api owner:create`: creates the single owner account and their city (FR-005).
 * Asks for the email, display name, and password (twice); refuses when an owner already exists.
 */
runCommand(async () => {
  const prompt = createPrompter();
  const prisma = await connectForCommand();
  try {
    const email = await prompt.ask('Owner email: ');
    const displayName = await prompt.ask('Display name: ');
    const password = await prompt.askHidden('Password (at least 12 characters): ');
    const confirmation = await prompt.askHidden('Repeat the password: ');
    if (password !== confirmation) throw new Error('The passwords do not match.');
    const owner = await createOwner(prisma, { email, displayName, password });
    console.log(`Owner ${owner.email} created with their city. You can now sign in.`);
  } finally {
    prompt.close();
    await prisma.$disconnect();
  }
});
