import { ReactFlowProvider } from '@xyflow/react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import { createWorkflow } from '@/domain/factory';
import type { WorkflowNode } from '@/domain/workflow';
import { i18n } from '@/i18n';
import { edge, node } from '@/test/graph';
import { TooltipProvider } from '@/ui/tooltip';
import { RunStoreContext, createRunStore } from '../../simulation/runStore';
import { EditorContext } from '../editorContext';
import { createEditorStore } from '../editorStore';
import { useEditorCommands } from '../useEditorCommands';
import { Inspector } from './Inspector';

function Subject() {
  return <Inspector commands={useEditorCommands()} />;
}

function setup(middle: WorkflowNode) {
  const store = createEditorStore(
    createWorkflow('Test', {
      nodes: [node('start', 'start'), middle, node('end', 'end')],
      edges: [edge('start', middle.id), edge(middle.id, 'end')],
    }),
  );
  store.getState().select([middle.id]);
  render(
    <ReactFlowProvider>
      <TooltipProvider>
        <EditorContext value={{ store, toggleRun: () => {}, autosave: { current: null } }}>
          <RunStoreContext value={createRunStore(() => {})}>
            <Subject />
          </RunStoreContext>
        </EditorContext>
      </TooltipProvider>
    </ReactFlowProvider>,
  );
  return { store, user: userEvent.setup() };
}

afterEach(() => i18n.changeLanguage('en'));

it('writes to the store and explains an invalid value beside its field', async () => {
  const { store, user } = setup(node('mail', 'notification', { recipient: 'a@b.co' }));
  const recipient = screen.getByLabelText('Recipient');
  await user.clear(recipient);
  expect(recipient).toBeInvalid();
  expect(recipient).toHaveAccessibleDescription('This field is required.');
  await user.type(recipient, 'lina@example.com');
  expect(recipient).toBeValid();
  expect(store.getState().toDocument().nodes[1]).toMatchObject({
    config: { recipient: 'lina@example.com' },
  });
});

it('translates a message that is already on screen when the language changes', async () => {
  setup(node('mail', 'notification', { message: '' }));
  expect(screen.getByLabelText('Message')).toHaveAccessibleDescription('This field is required.');
  await act(() => i18n.changeLanguage('ar'));
  expect(screen.getByLabelText('الرسالة')).toHaveAccessibleDescription('هذا الحقل مطلوب.');
});

it('can empty and refill the delay without jumping back to a number', async () => {
  const { store, user } = setup(node('wait', 'delay', { amount: 5 }));
  const amount = screen.getByLabelText('Wait for');
  await user.clear(amount);
  expect(amount).toHaveDisplayValue('');
  expect(amount).toHaveAccessibleDescription('Enter a number greater than zero.');
  await user.type(amount, '12');
  expect(store.getState().toDocument().nodes[1]).toMatchObject({ config: { amount: 12 } });
});

it('disconnects a node without the canvas', async () => {
  const { store, user } = setup(node('wait', 'delay'));
  await user.click(screen.getByRole('button', { name: 'Disconnect end' }));
  expect(store.getState().edges).toHaveLength(1);
});
