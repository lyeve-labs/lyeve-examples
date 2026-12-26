import { fail, redirect } from '@sveltejs/kit';
import { LyeveError } from '#lib/lyeve/index.ts';
import { createTicket } from '#lib/server/desk.ts';
import type { Actions } from './$types';

// The engine stores requester_email in a text column, so the address is only
// as good as this check.
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const actions: Actions = {
	default: async ({ request }) => {
		const form = await request.formData();
		const values = {
			requesterName: String(form.get('requester_name') ?? '').trim(),
			requesterEmail: String(form.get('requester_email') ?? '').trim(),
			subject: String(form.get('subject') ?? '').trim(),
			body: String(form.get('body') ?? '').trim()
		};

		if (!values.requesterName) return fail(400, { ...values, message: 'Tell us who you are.' });
		if (!EMAIL.test(values.requesterEmail))
			return fail(400, { ...values, message: 'That email address does not look right.' });
		if (!values.subject) return fail(400, { ...values, message: 'A ticket needs a subject.' });
		if (!values.body) return fail(400, { ...values, message: 'Describe what went wrong.' });
		// The form's maxlength binds only a browser, and the body goes to the model.
		if (
			values.requesterName.length > 80 ||
			values.requesterEmail.length > 120 ||
			values.subject.length > 120 ||
			values.body.length > 4000
		)
			return fail(400, { ...values, message: 'That ticket is too long. Shorten it and send it again.' });

		let slug: string;
		try {
			slug = await createTicket(values);
		} catch (err) {
			return fail(502, { ...values, message: describe(err, 'The ticket was not saved.') });
		}

		redirect(303, `/tickets/${slug}`);
	}
};

/** A refusal names the engine's request id, which finds it in the engine's log. */
function describe(err: unknown, fallback: string): string {
	if (!(err instanceof LyeveError)) return fallback;
	const message = err.fieldErrors[0]?.message || err.message || fallback;
	return err.requestId ? `${message} (request ${err.requestId})` : message;
}
