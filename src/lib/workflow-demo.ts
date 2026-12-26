// The routes in WorkflowDemo.astro. Every step restates something the article "Roles, Not Tools" already says:
// change the article first, then this file. Where the article does not say who acted, `lane` is null.

export const LANES = ['me', 'claude', 'gpt', 'vendor'] as const;
export type Lane = (typeof LANES)[number];

export interface Evidence {
	name: string;
	detail: string;
	/** Contradicts what an earlier step claimed. */
	bad?: boolean;
}

export interface Step {
	lane: Lane | null;
	text: string;
	adds?: Evidence[];
	/** Shown where the problem surfaces. */
	stop?: string;
}

export interface Route {
	label: string;
	steps: Step[];
	lesson: string;
}

export interface Demo {
	legend: string;
	lanes: Record<Lane, string>;
	step: (n: number, total: number) => string;
	evidence: string;
	noEvidence: string;
	back: string;
	next: string;
	again: string;
	routes: Route[];
}

const en: Demo = {
	legend: 'Follow a task',
	lanes: { me: 'Me', claude: 'Claude', gpt: 'GPT', vendor: 'Vendor' },
	step: (n, total) => `Step ${n} of ${total}`,
	evidence: 'Evidence so far',
	noEvidence: 'None yet',
	back: 'Back',
	next: 'Next step',
	again: 'Start again',
	routes: [
		{
			label: 'A normal run',
			steps: [
				{ lane: 'me', text: 'I set the goal and approve the work.' },
				{
					lane: 'claude',
					text: 'Claude writes the task into a shared queue file.',
					adds: [{ name: 'Task', detail: 'Scope, exact target values, fields that must not change, stop conditions, read-back checks, evidence to save' }],
				},
				{ lane: 'me', text: 'I tell GPT: “Read AGENTS.md, run Tn.” I carry every task from one agent to the next by hand.' },
				{ lane: 'gpt', text: 'GPT backs up the page before touching it.', adds: [{ name: 'Before', detail: 'JSON backup of the page' }] },
				{
					lane: 'gpt',
					text: 'GPT edits, reloads and reads the page back. Any mismatch or missing field means stop, restore and mark the task PAUSED.',
					adds: [{ name: 'After', detail: 'JSON of what was stored' }, { name: 'Work log', detail: 'What GPT did' }],
				},
				{ lane: 'claude', text: 'Claude reviews from the files on disk, not from GPT’s chat.' },
				{ lane: 'me', text: 'I ask the vendor to publish.' },
				{ lane: 'vendor', text: 'The vendor publishes to the live site.' },
				{ lane: 'claude', text: 'Claude spot-checks the live site.' },
			],
			lesson: 'Of 29 queued tasks, 24 were completed, and 6 hit a stop condition at least once.',
		},
		{
			label: '1. “Done” that wasn’t',
			steps: [
				{
					lane: 'me',
					text: 'This was before the task queue. Management reviews the deletion plan and delegates approval to me. I approve each batch.',
					adds: [{ name: 'Approved list', detail: 'What may be deleted' }, { name: 'Backups', detail: 'Text of every page, before deletion' }],
				},
				{ lane: 'gpt', text: 'GPT deletes duplicates on the Chinese site. Checkbox selections carry over between pages of results.' },
				{ lane: 'gpt', text: 'GPT reports the batch complete.', adds: [{ name: 'GPT’s report', detail: 'Batch complete' }] },
				{
					lane: 'gpt',
					text: 'GPT notices that the counts do not add up, and corrects itself.',
					adds: [{ name: 'Counts', detail: 'Do not add up', bad: true }],
					stop: 'Caught by counting',
				},
				{ lane: 'gpt', text: 'In the redo, GPT refreshes the selection for every batch and checks counts before moving on.' },
				{
					lane: null,
					text: 'The reconciliation has the same problem. The panel’s list of deleted items silently drops entries at page boundaries.',
					adds: [{ name: 'Deleted list', detail: 'Count looks short', bad: true }],
				},
				{
					lane: null,
					text: 'Counts are reconciled against the total the panel reports, and missing items are recovered by exact ID.',
					adds: [{ name: 'Total and IDs', detail: 'Reconciled against the approved list' }],
				},
			],
			lesson: 'Nothing was deleted that shouldn’t have been. A completion message is a claim. Counts and IDs are evidence.',
		},
		{
			label: '2. Checking the wrong environment',
			steps: [
				{ lane: 'gpt', text: 'GPT runs a check before publishing.' },
				{ lane: 'gpt', text: 'The check flags text on the homepage.', adds: [{ name: 'Check result', detail: 'Text flagged' }] },
				{
					lane: null,
					text: 'GPT had read the live site, not staging. The result says nothing about what is about to be published.',
					adds: [{ name: 'Address read', detail: 'Live site, not staging', bad: true }],
					stop: 'The check doesn’t count',
				},
				{
					lane: null,
					text: 'From then on, every check has to state the URL it read, and only staging addresses count.',
					adds: [{ name: 'New rule', detail: 'State the URL' }],
				},
			],
			lesson: 'A check against the wrong system gives you confident, meaningless output.',
		},
		{
			label: '3. Correct change, zero effect',
			steps: [
				{
					lane: 'claude',
					text: 'Claude writes a task: remove a duplicated line from six product summaries.',
					adds: [{ name: 'Task', detail: 'Six summaries, one line each' }],
				},
				{ lane: 'gpt', text: 'GPT makes the edits. The task executes cleanly.', adds: [{ name: 'Edits', detail: 'Clean' }] },
				{ lane: 'gpt', text: 'GPT reads the pages back. Everything matches the task.', adds: [{ name: 'Read-back', detail: 'Matches the task' }] },
				{
					lane: 'me',
					text: 'Days later Claude and I both look at the live pages. The duplicate is still there.',
					adds: [{ name: 'Live page', detail: 'Duplicate still shown', bad: true }],
					stop: 'Still on the live page',
				},
				{
					lane: null,
					text: 'The template never displays that summary field. What visitors see comes from other fields.',
					adds: [{ name: 'Template', detail: 'Summary field not displayed', bad: true }],
				},
			],
			lesson: 'The workflow verified that the task was done right. Nobody verified that it was the right task.',
		},
		{
			label: '4. The reviewer was wrong too',
			steps: [
				{
					lane: 'claude',
					text: 'Claude scans the live site with a case-sensitive pattern. It mistakes a sentence in the body text for a specification field, and I miss it too.',
					adds: [{ name: 'Scan', detail: 'Reports a specification field' }],
				},
				{ lane: 'claude', text: 'Claude writes the follow-up task from that scan.', adds: [{ name: 'Task', detail: 'Based on the scan' }] },
				{
					lane: 'gpt',
					text: 'GPT finds that the page does not match the task’s description and stops, as the task told it to.',
					adds: [{ name: 'Page', detail: 'Does not match the task', bad: true }, { name: 'Task status', detail: 'PAUSED' }],
					stop: 'Stopped on its first run',
				},
			],
			lesson: 'The checking code needs checking. A stop condition on the executor side caught an error on the planning side.',
		},
		{
			label: '5. A save that silently truncated',
			steps: [
				{
					lane: 'gpt',
					text: 'GPT adds two mobile numbers to the phone field on the English site.',
					adds: [{ name: 'Backup', detail: 'Two landline numbers' }],
				},
				{ lane: 'gpt', text: 'GPT saves, and the save succeeds.', adds: [{ name: 'Save', detail: 'Succeeded' }] },
				{
					lane: 'gpt',
					text: 'GPT reloads and reads the field back. The panel cut the value at about 25 characters without an error.',
					adds: [{ name: 'Stored value', detail: 'Two landline numbers, then a bare +86', bad: true }],
					stop: 'Caught by reading it back',
				},
				{
					lane: 'gpt',
					text: 'GPT restores the original value, confirms the form matches the backup, and leaves the Chinese site untouched.',
					adds: [{ name: 'Form', detail: 'Matches the backup' }],
				},
				{ lane: 'me', text: 'I hand the change to the vendor.' },
				{ lane: 'vendor', text: 'The vendor adds the numbers to the footer template.' },
				{
					lane: null,
					text: 'Later, management points out that the Chinese site shows the number of a contact who exists only on the English site. Claude’s task had asked for both sites. The vendor corrects it.',
					adds: [{ name: 'Chinese footer', detail: 'A number from the wrong site', bad: true }],
				},
			],
			lesson: 'A successful save is not a successful change. Read back what was stored.',
		},
	],
};

const zhHans: Demo = {
	legend: '跟着一个任务走一遍',
	lanes: { me: '我', claude: 'Claude', gpt: 'GPT', vendor: '服务商' },
	step: (n, total) => `第 ${n} 步，共 ${total} 步`,
	evidence: '目前的证据',
	noEvidence: '还没有',
	back: '上一步',
	next: '下一步',
	again: '从头再看',
	routes: [
		{
			label: '正常流程',
			steps: [
				{ lane: 'me', text: '我定下目标，批准开工。' },
				{
					lane: 'claude',
					text: 'Claude 把任务写进共享的任务队列文件。',
					adds: [{ name: '任务', detail: '范围、精确的目标值、不准改动的字段、停止条件、回读检查、需要保存的证据' }],
				},
				{ lane: 'me', text: '我对 GPT 说：“Read AGENTS.md, run Tn”。每个任务都由我手动从一个 agent 带到下一个。' },
				{ lane: 'gpt', text: 'GPT 动手之前先备份页面。', adds: [{ name: '改动前', detail: '页面的 JSON 备份' }] },
				{
					lane: 'gpt',
					text: 'GPT 修改、刷新、回读。任何不一致或字段缺失，都要停止、还原、标记 PAUSED。',
					adds: [{ name: '改动后', detail: '实际存下来的 JSON' }, { name: '工作日志', detail: 'GPT 做了什么' }],
				},
				{ lane: 'claude', text: 'Claude 根据磁盘上的文件审核，而不是看 GPT 的对话。' },
				{ lane: 'me', text: '我请服务商发布。' },
				{ lane: 'vendor', text: '服务商发布到线上网站。' },
				{ lane: 'claude', text: 'Claude 抽查线上网站。' },
			],
			lesson: '29 个排入队列的任务里，24 个完成，6 个至少触发过一次停止条件。',
		},
		{
			label: '1. 说“完成”了，其实没有',
			steps: [
				{
					lane: 'me',
					text: '这时还没有任务队列。管理层审阅删除计划并授权给我，每一批由我审批。',
					adds: [{ name: '批准清单', detail: '哪些可以删' }, { name: '备份', detail: '每个页面的文字资料，删除前都有' }],
				},
				{ lane: 'gpt', text: 'GPT 在中文站删除重复项。勾选状态会在结果翻页之间保留下来。' },
				{ lane: 'gpt', text: 'GPT 报告这一批已完成。', adds: [{ name: 'GPT 的报告', detail: '这一批已完成' }] },
				{
					lane: 'gpt',
					text: 'GPT 发现数量对不上，自己纠正了。',
					adds: [{ name: '数量', detail: '对不上', bad: true }],
					stop: '靠数数量发现',
				},
				{ lane: 'gpt', text: '重做时，GPT 每一批都刷新勾选，核对数量后才继续。' },
				{
					lane: null,
					text: '核对环节也有同样的问题：后台的“已删除”列表会在翻页边界处悄悄漏掉条目。',
					adds: [{ name: '已删除列表', detail: '数出来偏少', bad: true }],
				},
				{
					lane: null,
					text: '数量改为对照后台显示的总数核对，缺的条目用精确 ID 查询找回。',
					adds: [{ name: '总数和 ID', detail: '与批准清单逐个核对' }],
				},
			],
			lesson: '最终没有误删任何东西。完成报告只是一种说法，数量和 ID 才是证据。',
		},
		{
			label: '2. 查错了环境',
			steps: [
				{ lane: 'gpt', text: 'GPT 在发布前做一次检查。' },
				{ lane: 'gpt', text: '检查标出了首页上的一段文字。', adds: [{ name: '检查结果', detail: '标出一段文字' }] },
				{
					lane: null,
					text: 'GPT 读的是线上网站，不是 staging。这个结果说明不了即将发布的内容。',
					adds: [{ name: '读取的地址', detail: '线上网站，不是 staging', bad: true }],
					stop: '这次检查不算数',
				},
				{
					lane: null,
					text: '从那以后，每次检查都必须写明读取的 URL，只有 staging 地址才算数。',
					adds: [{ name: '新规则', detail: '写明 URL' }],
				},
			],
			lesson: '对着错误的系统做检查，得到的是自信但毫无意义的结果。',
		},
		{
			label: '3. 改对了，但没有效果',
			steps: [
				{
					lane: 'claude',
					text: 'Claude 写任务：从六个产品摘要里删掉一行重复内容。',
					adds: [{ name: '任务', detail: '六个摘要，各删一行' }],
				},
				{ lane: 'gpt', text: 'GPT 完成修改，执行干净。', adds: [{ name: '修改', detail: '没有异常' }] },
				{ lane: 'gpt', text: 'GPT 回读页面，结果和任务一致。', adds: [{ name: '回读', detail: '和任务一致' }] },
				{
					lane: 'me',
					text: '几天后 Claude 和我都看了线上页面，重复的那行还在。',
					adds: [{ name: '线上页面', detail: '仍显示重复内容', bad: true }],
					stop: '线上还在',
				},
				{
					lane: null,
					text: '模板根本不显示这个摘要字段，访客看到的内容来自别的字段。',
					adds: [{ name: '模板', detail: '不显示摘要字段', bad: true }],
				},
			],
			lesson: '这个工作流验证了任务做得对，却没人确认这是不是对的任务。',
		},
		{
			label: '4. 审核者也会错',
			steps: [
				{
					lane: 'claude',
					text: 'Claude 扫描线上网站时用的模式区分大小写，把正文里的一句话误认成了规格字段，我也没看出来。',
					adds: [{ name: '扫描结果', detail: '报告有规格字段' }],
				},
				{ lane: 'claude', text: 'Claude 根据这次扫描写后续任务。', adds: [{ name: '任务', detail: '依据是这次扫描' }] },
				{
					lane: 'gpt',
					text: 'GPT 发现页面和任务描述对不上，于是按任务要求停了下来。',
					adds: [{ name: '页面', detail: '和任务描述对不上', bad: true }, { name: '任务状态', detail: 'PAUSED' }],
					stop: '第一次运行就暂停',
				},
			],
			lesson: '检查代码本身也需要检查。执行端的一个停止条件，拦下了规划端的错误。',
		},
		{
			label: '5. 保存时被悄悄截断',
			steps: [
				{
					lane: 'gpt',
					text: 'GPT 在英文站的电话字段里加两个手机号。',
					adds: [{ name: '备份', detail: '两个座机号' }],
				},
				{ lane: 'gpt', text: 'GPT 保存，保存成功。', adds: [{ name: '保存', detail: '成功' }] },
				{
					lane: 'gpt',
					text: 'GPT 刷新后回读这个字段。后台在大约 25 个字符处截断了内容，没有任何报错。',
					adds: [{ name: '实际存下的值', detail: '两个座机号，后面跟着光秃秃的 +86', bad: true }],
					stop: '靠回读发现',
				},
				{
					lane: 'gpt',
					text: 'GPT 还原原值，确认表单与备份一致，中文站没有动。',
					adds: [{ name: '表单', detail: '与备份一致' }],
				},
				{ lane: 'me', text: '我把这项改动转交给服务商。' },
				{ lane: 'vendor', text: '服务商把号码加进页脚模板。' },
				{
					lane: null,
					text: '后来管理层指出，中文站上有一个只属于英文站联系人的号码。Claude 写任务时要求两个站都加。服务商随后改正。',
					adds: [{ name: '中文站页脚', detail: '号码加错了站', bad: true }],
				},
			],
			lesson: '保存成功不等于改动成功。要把实际存下来的内容读回来。',
		},
	],
};

export const WORKFLOW_DEMO = { en, 'zh-hans': zhHans };
