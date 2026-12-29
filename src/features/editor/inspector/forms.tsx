import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CHANNELS,
  DELAY_UNITS,
  HTTP_METHODS,
  OPERATORS,
  UNARY_OPERATORS,
  type NodeConfig,
  type NodeKind,
} from '@/domain/workflow';
import { createId } from '@/lib/id';
import { Field, Input } from '@/ui/field';
import { Select } from '@/ui/select';
import { Segmented } from '@/ui/segmented';
import { Rows, TextField, type FormContext } from './fields';

type FormProps<K extends NodeKind> = {
  config: NodeConfig<K>;
  form: FormContext;
  /** `field` names the undo step: typing in one field is one step. */
  change: (field: string, changes: Partial<NodeConfig<K>>) => void;
};

function StartForm({ config, form, change }: FormProps<'start'>) {
  const { t } = useTranslation();
  return (
    <TextField
      form={form}
      name="sampleInput"
      label={t('inspector.sampleInput')}
      hint={t('inspector.sampleInputHint')}
      value={config.sampleInput}
      onChange={(sampleInput) => change('sampleInput', { sampleInput })}
      rows={11}
      code
    />
  );
}

function ActionForm({ config, form, change }: FormProps<'action'>) {
  const { t } = useTranslation();
  return (
    <>
      <Field label={t('inspector.method')}>
        {(aria) => (
          <Select
            {...aria}
            value={config.method}
            options={HTTP_METHODS.map((method) => ({ value: method, label: method }))}
            onChange={(method) => change('method', { method })}
          />
        )}
      </Field>
      <TextField
        form={form}
        name="url"
        label={t('inspector.url')}
        value={config.url}
        onChange={(url) => change('url', { url })}
        rows={2}
        code
        template
      />
      <div className="flex flex-col items-start gap-1.5">
        <span className="text-xs font-medium text-muted">{t('inspector.outcome')}</span>
        <Segmented
          label={t('inspector.outcome')}
          value={config.outcome}
          options={(['success', 'failure'] as const).map((value) => ({
            value,
            label: t(`inspector.outcomes.${value}`),
          }))}
          onChange={(outcome) => change('outcome', { outcome })}
        />
      </div>
      {config.outcome === 'success' ? (
        <TextField
          form={form}
          name="response"
          label={t('inspector.response')}
          value={config.response}
          onChange={(response) => change('response', { response })}
          rows={5}
          code
        />
      ) : (
        <div className="flex flex-col items-start gap-1.5">
          <span className="text-xs font-medium text-muted">{t('inspector.onError')}</span>
          <Segmented
            label={t('inspector.onError')}
            value={config.onError}
            options={(['stop', 'continue'] as const).map((value) => ({
              value,
              label: t(`inspector.onErrors.${value}`),
            }))}
            onChange={(onError) => change('onError', { onError })}
          />
        </div>
      )}
      <TextField
        form={form}
        name="saveAs"
        label={t('inspector.saveAs')}
        hint={t('inspector.saveAsHint', { example: `{{${config.saveAs || 'result'}}}` })}
        value={config.saveAs}
        onChange={(saveAs) => change('saveAs', { saveAs })}
        code
      />
    </>
  );
}

function ConditionForm({ config, form, change }: FormProps<'condition'>) {
  const { t } = useTranslation();
  const { rules } = config;
  return (
    <>
      {rules.length > 1 && (
        <Field label={t('inspector.match')}>
          {(aria) => (
            <Select
              {...aria}
              value={config.match}
              options={(['all', 'any'] as const).map((value) => ({
                value,
                label: t(`inspector.matches.${value}`),
              }))}
              onChange={(match) => change('match', { match })}
            />
          )}
        </Field>
      )}
      <Rows
        title={t('inspector.rules')}
        rows={rules}
        error={form.errorOf('rules')}
        rowLabel={(index) => t('inspector.rule', { index: index + 1 })}
        removeLabel={(index) => t('inspector.removeRule', { index: index + 1 })}
        addLabel={t('inspector.addRule')}
        onAdd={() =>
          change('addRule', {
            rules: [...rules, { id: createId('rule'), field: '', operator: 'equals', value: '' }],
          })
        }
        onRemove={(id) => change('removeRule', { rules: rules.filter((rule) => rule.id !== id) })}
        onChange={(next) => change('rules', { rules: next })}
      >
        {(rule, index, update) => (
          <>
            <TextField
              form={form}
              name={`rules.${index}.field`}
              label={t('inspector.field')}
              value={rule.field}
              onChange={(field) => update({ field })}
              code
              suggestPaths
            />
            <Field label={t('inspector.operator')}>
              {(aria) => (
                <Select
                  {...aria}
                  value={rule.operator}
                  options={OPERATORS.map((value) => ({ value, label: t(`operators.${value}`) }))}
                  onChange={(operator) => update({ operator })}
                />
              )}
            </Field>
            {!UNARY_OPERATORS.has(rule.operator) && (
              <TextField
                form={form}
                name={`rules.${index}.value`}
                label={t('inspector.value')}
                value={rule.value}
                onChange={(value) => update({ value })}
                template
              />
            )}
          </>
        )}
      </Rows>
    </>
  );
}

function NotificationForm({ config, form, change }: FormProps<'notification'>) {
  const { t } = useTranslation();
  return (
    <>
      <Field label={t('inspector.channel')}>
        {(aria) => (
          <Select
            {...aria}
            value={config.channel}
            options={CHANNELS.map((value) => ({ value, label: t(`channels.${value}`) }))}
            onChange={(channel) => change('channel', { channel })}
          />
        )}
      </Field>
      <TextField
        form={form}
        name="recipient"
        label={t('inspector.recipient')}
        value={config.recipient}
        onChange={(recipient) => change('recipient', { recipient })}
        code
        template
      />
      <TextField
        form={form}
        name="message"
        label={t('inspector.message')}
        value={config.message}
        onChange={(message) => change('message', { message })}
        rows={5}
        template
      />
    </>
  );
}

function DelayForm({ config, form, change }: FormProps<'delay'>) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 items-start gap-3">
      <Field label={t('inspector.amount')} error={form.errorOf('amount')}>
        {(aria) => (
          <Input
            {...aria}
            type="number"
            min={1}
            inputMode="decimal"
            // Zero stands for "not set", so the field can be emptied while typing.
            value={config.amount === 0 ? '' : config.amount}
            onChange={(event) => change('amount', { amount: Number(event.target.value) || 0 })}
          />
        )}
      </Field>
      <Field label={t('inspector.unit')}>
        {(aria) => (
          <Select
            {...aria}
            value={config.unit}
            options={DELAY_UNITS.map((value) => ({ value, label: t(`units.${value}`) }))}
            onChange={(unit) => change('unit', { unit })}
          />
        )}
      </Field>
    </div>
  );
}

function DataForm({ config, form, change }: FormProps<'data'>) {
  const { t } = useTranslation();
  const { assignments } = config;
  return (
    <Rows
      title={t('inspector.assignments')}
      rows={assignments}
      error={form.errorOf('assignments')}
      rowLabel={(index) => t('inspector.assignment', { index: index + 1 })}
      removeLabel={(index) => t('inspector.removeAssignment', { index: index + 1 })}
      addLabel={t('inspector.addAssignment')}
      onAdd={() =>
        change('addAssignment', {
          assignments: [...assignments, { id: createId('set'), path: '', value: '' }],
        })
      }
      onRemove={(id) =>
        change('removeAssignment', { assignments: assignments.filter((item) => item.id !== id) })
      }
      onChange={(next) => change('assignments', { assignments: next })}
    >
      {(assignment, index, update) => (
        <>
          <TextField
            form={form}
            name={`assignments.${index}.path`}
            label={t('inspector.path')}
            value={assignment.path}
            onChange={(path) => update({ path })}
            code
            suggestPaths
          />
          <TextField
            form={form}
            name={`assignments.${index}.value`}
            label={t('inspector.value')}
            value={assignment.value}
            onChange={(value) => update({ value })}
            template
          />
        </>
      )}
    </Rows>
  );
}

function EndForm({ config, form, change }: FormProps<'end'>) {
  const { t } = useTranslation();
  return (
    <TextField
      form={form}
      name="result"
      label={t('inspector.result')}
      value={config.result}
      onChange={(result) => change('result', { result })}
      template
    />
  );
}

/** A mapped type again: a node kind without a form does not compile. */
export const CONFIG_FORMS: { [K in NodeKind]: ComponentType<FormProps<K>> } = {
  start: StartForm,
  action: ActionForm,
  condition: ConditionForm,
  notification: NotificationForm,
  delay: DelayForm,
  data: DataForm,
  end: EndForm,
};
