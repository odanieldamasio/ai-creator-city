import { connectForCommand, runCommand } from '../../cli/database.js';
import { createPrompter } from '../../cli/prompt.js';
import { systemClock } from '../../common/clock/clock.js';
import { resetOwnerPassword } from './owner-accounts.js';

/**
 * `pnpm --filter api owner:reset-password`: sets a new owner password and signs out every session
 * of the owner (FR-005). There is no self-service password recovery.
 */
runCommand(async () => {
  const prompt = createPrompter();
  const prisma = await connectForCommand();
  try {
    const email = await prompt.ask('Owner email: ');
    const password = await prompt.askHidden('New password (at least 12 characters): ');
    const confirmation = await prompt.askHidden('Repeat the new password: ');
    if (password !== confirmation) throw new Error('The passwords do not match.');
    const result = await resetOwnerPassword(prisma, systemClock, { email, password });
    console.log(`Password changed. ${result.endedSessions} session(s) ended.`);
  } finally {
    prompt.close();
    await prisma.$disconnect();
  }
});
