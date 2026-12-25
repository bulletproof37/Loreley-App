import { useCallback } from 'react';
import { Block, BlockInput } from '../types';
import * as db from '../lib/db';
import { notifyError } from '../lib/notify';
import { useLive } from './useLive';

export function useBlocks(year: number) {
  const { items: blocks, loading, error, refetch } = useLive(useCallback(() => db.listBlocks(year), [year]));

  const createBlock = useCallback(async (input: BlockInput): Promise<Block | null> => {
    try {
      const block = await db.createBlock(input);
      await refetch();
      return block;
    } catch (err) {
      notifyError(err);
      return null;
    }
  }, [refetch]);

  const updateBlock = useCallback(async (id: number, input: BlockInput): Promise<Block | null> => {
    try {
      const block = await db.updateBlock(id, input);
      await refetch();
      return block;
    } catch (err) {
      notifyError(err);
      return null;
    }
  }, [refetch]);

  const deleteBlock = useCallback(async (id: number): Promise<boolean> => {
    try {
      await db.deleteBlock(id);
      await refetch();
      return true;
    } catch (err) {
      notifyError(err);
      return false;
    }
  }, [refetch]);

  return { blocks, loading, error, refetch, createBlock, updateBlock, deleteBlock };
}
