/**
 * The dataset of Quillwren, a fictional company that sells a shift scheduling
 * app to clinics, cafes and small shops. The help desk is the first part of
 * its operations to come in. The categories here are the labels the triage
 * flow chooses from, so every article answers questions of one category.
 */

export type Category = 'billing' | 'account' | 'bug' | 'how_to';
export type Priority = 'urgent' | 'high' | 'normal' | 'low';

export interface SeedArticle {
	slug: string;
	title: string;
	category: Category;
	body: string;
}

export interface SeedReply {
	author: string;
	role: 'agent' | 'requester';
	body: string;
}

export interface SeedTicket {
	slug: string;
	subject: string;
	status: 'open' | 'pending' | 'closed';
	category: Category;
	priority: Priority;
	name: string;
	email: string;
	body: string;
	replies: SeedReply[];
}

export const articles: SeedArticle[] = [
	{
		slug: 'ops-kb-how-billing-works',
		title: 'How Quillwren bills a workspace',
		category: 'billing',
		body: 'A workspace is billed per active scheduled person per month. A person counts as active in a month when they hold at least one published shift in it. Invited people who never get a shift are free. The invoice is issued on the first day of the month for the month before, and the card on file is charged three days later.'
	},
	{
		slug: 'ops-kb-change-plan',
		title: 'Moving between the Team and Business plans',
		category: 'billing',
		body: 'An owner moves a workspace between plans under Settings, Billing, Plan. An upgrade starts at once and the difference for the rest of the month appears on the next invoice as a prorated line. A downgrade takes effect on the first day of the next month, so features stay available until then.'
	},
	{
		slug: 'ops-kb-invoice-details',
		title: 'Adding a VAT number or a purchase order to invoices',
		category: 'billing',
		body: 'Owners add a VAT number, a billing address and a purchase order reference under Settings, Billing, Invoice details. The VAT number is checked with the EU VIES service and must start with its country prefix, such as DE or PT. Changes apply to the next invoice. Past invoices can be reissued with the new details from the invoice list.'
	},
	{
		slug: 'ops-kb-failed-payment',
		title: 'What happens when a card payment fails',
		category: 'billing',
		body: 'When a charge fails we retry it after one, three and seven days and email the owners each time. The workspace keeps working during those seven days. After the last failed retry, scheduling becomes read only until an owner updates the card under Settings, Billing, Payment method, which retries the charge at once.'
	},
	{
		slug: 'ops-kb-refunds',
		title: 'Refunds and credits',
		category: 'billing',
		body: 'We refund a charge in full when a workspace is canceled within 14 days of its first paid invoice. Outside that window an overcharge, for example people counted active by mistake, is returned as a credit on the next invoice. Support can issue either one. Ask from the billing owner address so we can confirm the request.'
	},
	{
		slug: 'ops-kb-reset-password',
		title: 'Resetting a forgotten password',
		category: 'account',
		body: 'Choose Forgot password on the sign-in page and enter the address you sign in with. The reset link arrives within a few minutes and works for one hour. If nothing arrives, check that the address is the one your manager invited, because a person invited under a work address cannot reset a personal one.'
	},
	{
		slug: 'ops-kb-two-step',
		title: 'Two-step sign-in and lost phones',
		category: 'account',
		body: 'Two-step sign-in uses an authenticator app. When it is turned on, each person gets ten recovery codes, and each code works once. A person who lost their phone and their codes asks a workspace owner, who can reset two-step sign-in for them under People. Support cannot bypass it, by design.'
	},
	{
		slug: 'ops-kb-transfer-ownership',
		title: 'Transferring workspace ownership',
		category: 'account',
		body: 'An owner makes another person an owner under People by choosing Make owner. A workspace can have several owners, and the last owner cannot leave until another one exists. When the only owner has left the company, support can transfer ownership after a written request from an address on the workspace domain.'
	},
	{
		slug: 'ops-kb-sso',
		title: 'Single sign-on with Google or Microsoft',
		category: 'account',
		body: 'On the Business plan, an owner turns on single sign-on under Settings, Security. People then sign in with their Google or Microsoft work account and no longer have a Quillwren password. A person whose address is not on the verified domain keeps signing in with a password until an owner adds that domain.'
	},
	{
		slug: 'ops-kb-remove-person',
		title: 'Removing a person who left',
		category: 'account',
		body: 'A manager removes a person under People by choosing Remove. Their future shifts become open shifts and their past shifts stay in reports. Removal ends every session the person had, on the web and in the mobile app, within a minute. A removed person stops counting as active from the next month.'
	},
	{
		slug: 'ops-kb-notifications-late',
		title: 'Shift notifications arrive late or not at all',
		category: 'bug',
		body: 'Push notifications depend on the phone. On Android, battery saving can hold them back, so allow Quillwren to run in the background. On iOS, check that notifications are on for Quillwren in Settings. Email notifications go out within a minute of publishing. If emails are late too, tell support the time you published.'
	},
	{
		slug: 'ops-kb-sync-calendar',
		title: 'Calendar feeds that stop updating',
		category: 'bug',
		body: 'Each person can subscribe to their shifts as a calendar feed. Google Calendar refreshes a subscribed feed only every 8 to 24 hours, which looks like a broken feed. Outlook refreshes about every 3 hours. A feed link stops working when the person resets it under Profile, so subscribe again with the new link.'
	},
	{
		slug: 'ops-kb-export-cuts-off',
		title: 'Timesheet export is missing rows',
		category: 'bug',
		body: 'The timesheet export in the browser holds at most 5,000 rows, and a longer period is cut off without a warning. We know about the missing warning and a fix is planned. Until then, export one month at a time, or use the scheduled export under Reports, which has no row limit.'
	},
	{
		slug: 'ops-kb-app-crash',
		title: 'The mobile app closes on start',
		category: 'bug',
		body: 'If the app closes right after it opens, update it from the store first, because versions older than 6.2 cannot read the current schedule format. If it still closes, sign out from the web under Profile, Sessions, then reinstall. Send support the phone model and the app version from the store page if neither helps.'
	},
	{
		slug: 'ops-kb-wrong-timezone',
		title: 'Shifts shown at the wrong time',
		category: 'bug',
		body: 'Every location has its own time zone under Settings, Locations. Shifts show in the time zone of their location, not the phone. When a location was created with the wrong zone, existing shifts keep their stored time after the zone is corrected, so check a few shifts after changing it and move them if needed.'
	},
	{
		slug: 'ops-kb-open-shifts',
		title: 'Posting open shifts people can claim',
		category: 'how_to',
		body: 'Create a shift without a person and publish it as an open shift. Everyone in the location who holds the required role gets a notification and can claim it in the app. A manager can require approval before a claim takes effect, under Settings, Scheduling, Open shifts.'
	},
	{
		slug: 'ops-kb-swap-shifts',
		title: 'Letting people swap shifts',
		category: 'how_to',
		body: 'A person offers a shift for a swap in the app and picks a colleague, or offers it to everyone with the same role. The colleague accepts, and the swap waits for a manager unless the location allows swaps without approval. Swaps never break the rest rules a location sets.'
	},
	{
		slug: 'ops-kb-templates',
		title: 'Reusing a week with schedule templates',
		category: 'how_to',
		body: 'Save any week as a template from the week menu. Applying a template copies its shifts into another week as drafts, with the same people where they are still available and open shifts where they are not. Nothing is published until you choose Publish, so a template can be adjusted first.'
	},
	{
		slug: 'ops-kb-time-off',
		title: 'Handling time off requests',
		category: 'how_to',
		body: 'People request time off in the app. Managers approve or decline under Requests, and an approved request blocks the person from being scheduled on those days. Shifts already planned in that period are flagged so the manager can reassign them. A location can set how far ahead requests must be made.'
	},
	{
		slug: 'ops-kb-labor-budget',
		title: 'Keeping a schedule inside its labor budget',
		category: 'how_to',
		body: 'Set an hourly cost per role or per person under People, and a weekly labor budget per location. The schedule header then shows planned cost against the budget as you build the week, and turns amber at 90 percent. Reports compare the planned cost with the hours actually clocked.'
	}
];

export const tickets: SeedTicket[] = [
	{
		slug: 'ops-charged-for-removed-staff',
		subject: 'Charged for staff who left in March',
		status: 'open',
		category: 'billing',
		priority: 'high',
		name: 'Grace Adeyemi',
		email: 'grace@harbourbakehouse.example',
		body: 'Our April invoice counts 23 people. Four of them left in March and I removed them on the 28th. Why are we paying for them?',
		replies: [
			{
				author: 'Grace Adeyemi',
				role: 'requester',
				body: 'To add to this, two of the four still show shifts in April in the report, which I did not create.'
			},
			{
				author: 'Grace Adeyemi',
				role: 'requester',
				body: 'I checked again and the April shifts came from a template I applied in February.'
			}
		]
	},
	{
		slug: 'ops-cannot-sign-in-after-phone-change',
		subject: 'Locked out after changing my phone',
		status: 'open',
		category: 'account',
		priority: 'urgent',
		name: 'Tomasz Wierzbicki',
		email: 't.wierzbicki@northfieldclinic.example',
		body: 'I got a new phone and the authenticator codes are gone. I am the only person who builds the rota for 40 nurses and next week is not published yet.',
		replies: [
			{
				author: 'Ana Ribeiro',
				role: 'agent',
				body: 'Sorry about the timing. We cannot turn off two-step sign-in from our side, but any other owner of your workspace can reset it for you under People. Is there a second owner?'
			},
			{
				author: 'Tomasz Wierzbicki',
				role: 'requester',
				body: 'There is one, our practice manager, but she is away until Monday.'
			},
			{
				author: 'Tomasz Wierzbicki',
				role: 'requester',
				body: 'Could you at least publish next week for me? It is already built as a draft.'
			}
		]
	},
	{
		slug: 'ops-push-notifications-android',
		subject: 'Staff on Android do not get shift notifications',
		status: 'open',
		category: 'bug',
		priority: 'normal',
		name: 'Lucia Ferraro',
		email: 'lucia@ferraroespresso.example',
		body: 'Since last week, three of my baristas with Android phones get no notification when I publish the week. The iPhone users get them.',
		replies: [
			{
				author: 'Ben Okafor',
				role: 'agent',
				body: 'Thanks. Which phone models are they using? Some makers stop background apps more aggressively after a system update.'
			},
			{
				author: 'Lucia Ferraro',
				role: 'requester',
				body: 'Two Samsung and one Xiaomi, all updated last week as far as I know.'
			},
			{
				author: 'Ben Okafor',
				role: 'agent',
				body: 'Both makers reset the battery settings on that update. Ask them to allow Quillwren to run in the background, then publish a small change to test.'
			}
		]
	},
	{
		slug: 'ops-template-copies-people-on-leave',
		subject: 'Template puts people on shifts during their holiday',
		status: 'open',
		category: 'how_to',
		priority: 'low',
		name: 'Henrik Lund',
		email: 'henrik@lundhardware.example',
		body: 'When I apply my standard week template, people who have approved time off still get their usual shifts. Is there a setting for this?',
		replies: [
			{
				author: 'Ana Ribeiro',
				role: 'agent',
				body: 'A template should leave those shifts open. Was the time off approved before or after you applied the template?'
			},
			{
				author: 'Henrik Lund',
				role: 'requester',
				body: 'After, I think. I applied it on Friday and approved the requests on Monday.'
			},
			{
				author: 'Ana Ribeiro',
				role: 'agent',
				body: 'That explains it. A template checks time off when it is applied. Shifts planned before the approval are flagged under Requests so you can reassign them.'
			}
		]
	},
	{
		slug: 'ops-export-only-shows-half-month',
		subject: 'Timesheet export stops halfway through the month',
		status: 'open',
		category: 'bug',
		priority: 'high',
		name: 'Priscilla Nwosu',
		email: 'p.nwosu@greenlanecare.example',
		body: 'Exporting March timesheets gives me data up to the 14th and nothing after. Payroll runs on Friday.',
		replies: [
			{
				author: 'Ben Okafor',
				role: 'agent',
				body: 'That matches the 5,000 row limit of the browser export, which cuts off without telling you. The scheduled export under Reports has no limit and will give you the whole month today.'
			},
			{
				author: 'Priscilla Nwosu',
				role: 'requester',
				body: 'The scheduled export worked. Please add a warning, I nearly paid people for two weeks only.'
			}
		]
	},
	{
		slug: 'ops-vat-number-rejected',
		subject: 'VAT number rejected on invoice details',
		status: 'pending',
		category: 'billing',
		priority: 'normal',
		name: 'Joana Matos',
		email: 'joana@matosflorista.example',
		body: 'I enter our VAT number and the form says it is not valid. It is printed on every invoice we send, so I know it is right.',
		replies: [
			{
				author: 'Ana Ribeiro',
				role: 'agent',
				body: 'The number is checked with the EU service and needs its country prefix. Could you try it starting with PT, with no spaces?'
			},
			{
				author: 'Joana Matos',
				role: 'requester',
				body: 'I will try on Monday when I am back at the shop computer.'
			},
			{
				author: 'Ana Ribeiro',
				role: 'agent',
				body: 'That works. The form accepts the number as soon as the prefix is there, and the next invoice carries it.'
			}
		]
	},
	{
		slug: 'ops-calendar-feed-stale',
		subject: 'Google Calendar shows last week shifts',
		status: 'pending',
		category: 'bug',
		priority: 'low',
		name: 'Daniel Mbeki',
		email: 'daniel@mbekiautocare.example',
		body: 'My mechanics subscribe to their shifts in Google Calendar. Changes I make on Monday show up on Tuesday evening or later.',
		replies: [
			{
				author: 'Ben Okafor',
				role: 'agent',
				body: 'Google refreshes subscribed calendars only every 8 to 24 hours, and there is no way for us to push a change sooner. The Quillwren app always shows the current schedule. Would the app work for your team?'
			},
			{
				author: 'Daniel Mbeki',
				role: 'requester',
				body: 'I will ask them this week and let you know.'
			},
			{
				author: 'Ben Okafor',
				role: 'agent',
				body: 'Thanks. I will leave this waiting on you, and it closes on its own reply if the app suits them.'
			}
		]
	},
	{
		slug: 'ops-transfer-owner-left',
		subject: 'Our only owner left the company',
		status: 'pending',
		category: 'account',
		priority: 'high',
		name: 'Sienna Clarke',
		email: 'sienna.clarke@brightsidedental.example',
		body: 'The person who set up Quillwren for us has left and nobody else is an owner. I need to change the plan and the card.',
		replies: [
			{
				author: 'Ana Ribeiro',
				role: 'agent',
				body: 'We can transfer ownership to you. Please send a short request from an address on your practice domain, signed by a director, and we will make the change the same day.'
			}
		]
	},
	{
		slug: 'ops-labor-budget-ignores-overtime',
		subject: 'Labor budget ignores overtime rates',
		status: 'pending',
		category: 'how_to',
		priority: 'normal',
		name: 'Marco Bellini',
		email: 'marco@bellinitrattoria.example',
		body: 'The weekly budget bar says we are at 80 percent, but two cooks are on overtime that week. Does the planned cost include the overtime rate?',
		replies: [
			{
				author: 'Ben Okafor',
				role: 'agent',
				body: 'Planned cost uses the hourly cost you set per role or person. An overtime rate is applied only when you set one under Settings, Scheduling, Overtime. Is one set for your location?'
			},
			{
				author: 'Marco Bellini',
				role: 'requester',
				body: 'No, I did not know that setting existed. I will add it and check the bar again.'
			},
			{
				author: 'Ben Okafor',
				role: 'agent',
				body: 'Once it is set, the bar recalculates the week at once. I will keep this open until you confirm the numbers look right.'
			}
		]
	},
	{
		slug: 'ops-refund-after-cancel',
		subject: 'Refund after canceling in the first week',
		status: 'closed',
		category: 'billing',
		priority: 'normal',
		name: 'Olivia Hartmann',
		email: 'olivia@hartmannbooks.example',
		body: 'We canceled six days after the first invoice because the app did not suit our shop. Can we get the money back?',
		replies: [
			{
				author: 'Ana Ribeiro',
				role: 'agent',
				body: 'Yes, a cancellation within 14 days of the first paid invoice is refunded in full. I have issued it, and it reaches the card in five to ten days.'
			},
			{
				author: 'Olivia Hartmann',
				role: 'requester',
				body: 'Received, thank you for making it easy.'
			}
		]
	},
	{
		slug: 'ops-app-closes-on-start',
		subject: 'The app closes as soon as it opens',
		status: 'closed',
		category: 'bug',
		priority: 'high',
		name: 'Kwame Asante',
		email: 'kwame@asantepharmacy.example',
		body: 'Since this morning the app on my iPad closes right after the logo. My staff cannot see their shifts.',
		replies: [
			{
				author: 'Ben Okafor',
				role: 'agent',
				body: 'Versions older than 6.2 cannot read the current schedule format. Could you update the app from the App Store and try again?'
			},
			{
				author: 'Kwame Asante',
				role: 'requester',
				body: 'The update fixed it. The iPad had automatic updates turned off.'
			},
			{
				author: 'Ben Okafor',
				role: 'agent',
				body: 'Glad it works. I am closing this, reply here if it comes back.'
			}
		]
	},
	{
		slug: 'ops-swap-without-approval',
		subject: 'How do I let staff swap without asking me?',
		status: 'closed',
		category: 'how_to',
		priority: 'low',
		name: 'Freya Lindqvist',
		email: 'freya@lindqvistgym.example',
		body: 'Every swap waits for my approval and I approve all of them anyway. Can staff swap on their own?',
		replies: [
			{
				author: 'Ana Ribeiro',
				role: 'agent',
				body: 'Yes. Under Settings, Scheduling, Swaps, turn off Require approval for your location. Swaps still respect the rest rules you set.'
			},
			{
				author: 'Freya Lindqvist',
				role: 'requester',
				body: 'Done, that saves me a lot of taps. Thanks.'
			}
		]
	}
];
