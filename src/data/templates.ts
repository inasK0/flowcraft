import { createNode, createWorkflow } from '@/domain/factory';
import type {
  NodeConfig,
  NodeKind,
  SourceHandle,
  WorkflowDocument,
  WorkflowGraph,
  WorkflowNode,
} from '@/domain/workflow';
import type { Language } from '@/i18n';
import { createId } from '@/lib/id';

export const TEMPLATE_CATEGORIES = ['customers', 'orders', 'sales', 'internal'] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export type Template = {
  id: string;
  category: TemplateCategory;
  name: string;
  description: string;
  graph: WorkflowGraph;
};

/** Picks the text for the current language: `tr('Welcome', 'أهلًا')`. */
type Translate = (english: string, arabic: string) => string;

/** Columns and rows instead of pixels, so the examples stay aligned. */
const COLUMN = 264;
const ROW = 176;

function graphBuilder() {
  const nodes: Record<string, WorkflowNode> = {};
  const edges: WorkflowGraph['edges'] = [];
  return {
    add<K extends NodeKind>(
      key: string,
      kind: K,
      [column, row]: [number, number],
      name: string,
      config: Partial<NodeConfig<K>>,
    ) {
      const node = createNode(kind, name, { x: column * COLUMN, y: row * ROW });
      nodes[key] = { ...node, config: { ...node.config, ...config } } as WorkflowNode;
      return this;
    },
    /** `link('check:true', 'mail')` */
    link(...path: string[]) {
      path.slice(1).forEach((to, index) => {
        const [from = '', sourceHandle = 'out'] = path[index]!.split(':') as [
          string,
          SourceHandle?,
        ];
        const target = to.split(':')[0]!;
        edges.push({
          id: createId('edge'),
          source: nodes[from]!.id,
          sourceHandle,
          target: nodes[target]!.id,
        });
      });
      return this;
    },
    build: (): WorkflowGraph => ({ nodes: Object.values(nodes), edges }),
  };
}

const json = (value: unknown) => JSON.stringify(value, null, 2);
const rule = (
  field: string,
  operator: NodeConfig<'condition'>['rules'][number]['operator'],
  value = '',
) => ({
  id: createId('rule'),
  field,
  operator,
  value,
});
const set = (path: string, value: string) => ({ id: createId('set'), path, value });

const builders: Record<
  string,
  { category: TemplateCategory; build: (tr: Translate) => Omit<Template, 'id' | 'category'> }
> = {
  'order-processing': {
    category: 'orders',
    build: (tr) => ({
      name: tr('Order processing', 'معالجة الطلبات'),
      description: tr(
        'Checks the stock, charges the card or marks the order as delayed, then tells the customer.',
        'يفحص المخزون، ثم يحصّل المبلغ أو يؤجل الطلب، ثم يُعلم العميل.',
      ),
      graph: graphBuilder()
        .add('start', 'start', [0, 0.5], tr('Order received', 'وصول الطلب'), {
          sampleInput: json({
            order: { id: 'A-1042', quantity: 2, total: 148 },
            customer: { name: tr('Lina Haddad', 'لينا حداد'), email: 'lina@example.com' },
          }),
        })
        .add('stock', 'action', [1, 0.5], tr('Check stock', 'فحص المخزون'), {
          method: 'GET',
          url: 'https://api.example.com/stock?order={{order.id}}',
          response: json({ available: 12 }),
          saveAs: 'stock',
        })
        .add('check', 'condition', [2, 0.5], tr('Enough in stock?', 'هل الكمية متوفرة؟'), {
          rules: [rule('stock.available', 'greaterThan', '{{order.quantity}}')],
        })
        .add('charge', 'action', [3, 0], tr('Charge card', 'تحصيل المبلغ'), {
          method: 'POST',
          url: 'https://api.example.com/payments',
          response: json({ reference: 'PAY-88213' }),
          saveAs: 'payment',
        })
        .add('paid', 'data', [4, 0], tr('Mark as paid', 'وضع علامة مدفوع'), {
          assignments: [set('order.status', tr('confirmed', 'مؤكد'))],
        })
        .add('delayed', 'data', [3.5, 1], tr('Mark as delayed', 'وضع علامة مؤجل'), {
          assignments: [set('order.status', tr('delayed', 'مؤجل'))],
        })
        .add('notify', 'notification', [5, 0.5], tr('Tell the customer', 'إعلام العميل'), {
          recipient: '{{customer.email}}',
          message: tr(
            'Hi {{customer.name}}, your order {{order.id}} is {{order.status}}.',
            'أهلًا {{customer.name}}، حالة طلبك {{order.id}}: {{order.status}}.',
          ),
        })
        .add('end', 'end', [6, 0.5], tr('Done', 'تم'), {
          result: tr(
            'Order {{order.id}}: {{order.status}}',
            'الطلب {{order.id}}: {{order.status}}',
          ),
        })
        .link('start', 'stock', 'check')
        .link('check:true', 'charge', 'paid', 'notify', 'end')
        .link('check:false', 'delayed', 'notify')
        .build(),
    }),
  },

  'lead-qualification': {
    category: 'sales',
    build: (tr) => ({
      name: tr('Lead qualification', 'تأهيل العملاء المحتملين'),
      description: tr(
        'Looks up the company and sends promising leads to sales. The rest get a friendly email.',
        'يبحث عن الشركة ويحوّل العملاء الواعدين إلى المبيعات. أما الباقون فتصلهم رسالة لطيفة.',
      ),
      graph: graphBuilder()
        .add('start', 'start', [0, 0.5], tr('New lead', 'عميل محتمل جديد'), {
          sampleInput: json({
            lead: { name: tr('Omar Saleh', 'عمر صالح'), email: 'omar@example.com', budget: 8000 },
          }),
        })
        .add('enrich', 'action', [1, 0.5], tr('Look up company', 'البحث عن الشركة'), {
          method: 'GET',
          url: 'https://api.example.com/companies?email={{lead.email}}',
          response: json({ name: 'Example Ltd', employees: 120 }),
          saveAs: 'company',
          onError: 'continue',
        })
        .add('check', 'condition', [2, 0.5], tr('Worth a call?', 'هل يستحق الاتصال؟'), {
          match: 'any',
          rules: [
            rule('lead.budget', 'greaterThan', '10000'),
            rule('company.employees', 'greaterThan', '50'),
          ],
        })
        .add('deal', 'action', [3, 0], tr('Create deal', 'إنشاء صفقة'), {
          url: 'https://api.example.com/deals',
          response: json({ id: 'D-310' }),
          saveAs: 'deal',
        })
        .add('sales', 'notification', [4, 0], tr('Tell sales', 'إعلام المبيعات'), {
          channel: 'chat',
          recipient: '#sales',
          message: tr(
            '{{lead.name}} from {{company.name}} looks promising. Deal {{deal.id}}.',
            '{{lead.name}} من {{company.name}} عميل واعد. الصفقة {{deal.id}}.',
          ),
        })
        .add('qualified', 'end', [5, 0], tr('Qualified', 'مؤهل'), {
          result: tr('Deal {{deal.id}} created', 'أُنشئت الصفقة {{deal.id}}'),
        })
        .add('nurture', 'notification', [3, 1], tr('Send resources', 'إرسال مواد مفيدة'), {
          recipient: '{{lead.email}}',
          message: tr(
            'Hi {{lead.name}}, here are three guides to get you started.',
            'أهلًا {{lead.name}}، إليك ثلاثة أدلة للبدء.',
          ),
        })
        .add('later', 'end', [4, 1], tr('Keep in touch', 'متابعة لاحقة'), {
          result: tr('Added to the newsletter', 'أُضيف إلى النشرة البريدية'),
        })
        .link('start', 'enrich', 'check')
        .link('check:true', 'deal', 'sales', 'qualified')
        .link('check:false', 'nurture', 'later')
        .build(),
    }),
  },

  'approval-workflow': {
    category: 'internal',
    build: (tr) => ({
      name: tr('Expense approval', 'الموافقة على المصاريف'),
      description: tr(
        'Approves small expenses at once and asks a manager about the larger ones.',
        'يوافق على المصاريف الصغيرة فورًا، ويسأل المدير عن الكبيرة.',
      ),
      graph: graphBuilder()
        .add('start', 'start', [0, 0.5], tr('Expense submitted', 'تقديم المصروف'), {
          sampleInput: json({
            expense: { amount: 780, reason: tr('Conference ticket', 'تذكرة مؤتمر') },
            employee: { name: tr('Sara Nasser', 'سارة ناصر'), email: 'sara@example.com' },
          }),
        })
        .add('small', 'condition', [1, 0.5], tr('Below 500?', 'أقل من 500؟'), {
          rules: [rule('expense.amount', 'lessThan', '500')],
        })
        .add('auto', 'end', [2, 0], tr('Approved at once', 'موافقة فورية'), {
          result: tr('Approved automatically', 'تمت الموافقة تلقائيًا'),
        })
        .add('ask', 'notification', [2, 1], tr('Ask the manager', 'سؤال المدير'), {
          channel: 'chat',
          recipient: '@manager',
          message: tr(
            '{{employee.name}} asks for {{expense.amount}}: {{expense.reason}}',
            '{{employee.name}} يطلب {{expense.amount}}: {{expense.reason}}',
          ),
        })
        .add('wait', 'delay', [3, 1], tr('Wait for an answer', 'انتظار الرد'), {
          amount: 2,
          unit: 'days',
        })
        .add('decision', 'action', [4, 1], tr('Get the decision', 'جلب القرار'), {
          method: 'GET',
          url: 'https://api.example.com/decisions/latest',
          response: json({ approved: true }),
          saveAs: 'decision',
        })
        .add('approved', 'condition', [5, 1], tr('Approved?', 'هل تمت الموافقة؟'), {
          rules: [rule('decision.approved', 'equals', 'true')],
        })
        .add('yes', 'notification', [6, 0.5], tr('Send approval', 'إرسال الموافقة'), {
          recipient: '{{employee.email}}',
          message: tr('Your expense was approved.', 'تمت الموافقة على مصروفك.'),
        })
        .add('no', 'notification', [6, 1.5], tr('Send refusal', 'إرسال الرفض'), {
          recipient: '{{employee.email}}',
          message: tr('Your expense was not approved.', 'لم تتم الموافقة على مصروفك.'),
        })
        .add('end', 'end', [7, 1], tr('Answered', 'تم الرد'), {
          result: tr('The employee has an answer', 'وصل الرد إلى الموظف'),
        })
        .link('start', 'small')
        .link('small:true', 'auto')
        .link('small:false', 'ask', 'wait', 'decision', 'approved')
        .link('approved:true', 'yes', 'end')
        .link('approved:false', 'no', 'end')
        .build(),
    }),
  },

  'customer-onboarding': {
    category: 'customers',
    build: (tr) => ({
      name: tr('New customer onboarding', 'تهيئة عميل جديد'),
      description: tr(
        'Creates the account, says welcome, and sends a reminder if the profile is still empty.',
        'ينشئ الحساب ويرحّب بالعميل، ثم يذكّره إن بقي ملفه فارغًا.',
      ),
      graph: graphBuilder()
        .add('start', 'start', [0, 0.5], tr('Customer signs up', 'تسجيل عميل'), {
          sampleInput: json({
            customer: { name: tr('Lina Haddad', 'لينا حداد'), email: 'lina@example.com' },
          }),
        })
        .add('account', 'action', [1, 0.5], tr('Create account', 'إنشاء الحساب'), {
          url: 'https://api.example.com/accounts',
          response: json({ id: 'C-77', profile: { completed: false } }),
          saveAs: 'account',
        })
        .add('welcome', 'notification', [2, 0.5], tr('Welcome email', 'رسالة الترحيب'), {
          recipient: '{{customer.email}}',
          message: tr(
            'Welcome {{customer.name}}! Your account is ready.',
            'أهلًا بك {{customer.name}}! حسابك جاهز.',
          ),
        })
        .add('wait', 'delay', [3, 0.5], tr('Give it three days', 'مهلة ثلاثة أيام'), {
          amount: 3,
          unit: 'days',
        })
        .add('check', 'condition', [4, 0.5], tr('Profile completed?', 'هل اكتمل الملف؟'), {
          rules: [rule('account.profile.completed', 'equals', 'true')],
        })
        .add('active', 'end', [5, 0], tr('Active customer', 'عميل نشط'), {
          result: tr('Onboarding complete', 'اكتملت التهيئة'),
        })
        .add('remind', 'notification', [5, 1], tr('Send a reminder', 'إرسال تذكير'), {
          recipient: '{{customer.email}}',
          message: tr(
            'Hi {{customer.name}}, your profile is almost ready. Finish it in a minute.',
            'أهلًا {{customer.name}}، ملفك شبه جاهز. أكمله خلال دقيقة.',
          ),
        })
        .add('reminded', 'end', [6, 1], tr('Reminder sent', 'أُرسل التذكير'), {
          result: tr('Reminder sent', 'أُرسل التذكير'),
        })
        .link('start', 'account', 'welcome', 'wait', 'check')
        .link('check:true', 'active')
        .link('check:false', 'remind', 'reminded')
        .build(),
    }),
  },

  'customer-notification': {
    category: 'customers',
    build: (tr) => ({
      name: tr('Delivery notification', 'إشعار التوصيل'),
      description: tr(
        'Tells customers their parcel is on the way, using the channel they prefer.',
        'يخبر العميل بأن طرده في الطريق عبر القناة التي يفضلها.',
      ),
      graph: graphBuilder()
        .add('start', 'start', [0, 0.5], tr('Parcel shipped', 'شحن الطرد'), {
          sampleInput: json({
            parcel: { tracking: 'TR-55120' },
            customer: { phone: '+90 555 000 00 00', email: 'lina@example.com', prefers: 'sms' },
          }),
        })
        .add('check', 'condition', [1, 0.5], tr('Prefers SMS?', 'هل يفضّل الرسائل النصية؟'), {
          rules: [rule('customer.prefers', 'equals', 'sms')],
        })
        .add('sms', 'notification', [2, 0], tr('Send SMS', 'إرسال رسالة نصية'), {
          channel: 'sms',
          recipient: '{{customer.phone}}',
          message: tr(
            'Your parcel {{parcel.tracking}} is on the way.',
            'طردك {{parcel.tracking}} في الطريق.',
          ),
        })
        .add('email', 'notification', [2, 1], tr('Send email', 'إرسال بريد'), {
          recipient: '{{customer.email}}',
          message: tr(
            'Your parcel {{parcel.tracking}} is on the way.',
            'طردك {{parcel.tracking}} في الطريق.',
          ),
        })
        .add('end', 'end', [3, 0.5], tr('Customer informed', 'تم إعلام العميل'), {
          result: tr('Informed by {{customer.prefers}}', 'أُعلم عبر {{customer.prefers}}'),
        })
        .link('start', 'check')
        .link('check:true', 'sms', 'end')
        .link('check:false', 'email', 'end')
        .build(),
    }),
  },
};

export function getTemplates(language: Language): Template[] {
  const tr: Translate = (english, arabic) => (language === 'ar' ? arabic : english);
  return Object.entries(builders).map(([id, { category, build }]) => ({
    id,
    category,
    ...build(tr),
  }));
}

export function workflowFromTemplate(template: Template): WorkflowDocument {
  return createWorkflow(template.name, structuredClone(template.graph));
}
