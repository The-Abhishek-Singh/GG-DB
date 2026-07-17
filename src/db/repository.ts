/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { connectToDatabase, loadLocalData, saveLocalData } from "./connection.ts";
import mongoose from "mongoose";
import * as models from "./models.ts";

// Helper to generate custom IDs for JSON mode
function generateId(): string {
  return new mongoose.Types.ObjectId().toString();
}

export class Repository {
  static async find(modelName: string, query: Record<string, any> = {}): Promise<any[]> {
    const { isFallback } = await connectToDatabase();

    if (!isFallback) {
      const Model = (models as any)[`${modelName}Model`];
      if (!Model) throw new Error(`Model ${modelName} not found`);
      const results = await Model.find(query).lean().exec();
      return results.map((r: any) => ({ ...r, _id: r._id.toString() }));
    } else {
      const data = loadLocalData();
      const list = data[modelName] || [];
      return list.filter((item) => {
        for (const key in query) {
          if (query[key] !== undefined) {
            // handle simple query match
            const queryVal = query[key];
            const itemVal = item[key];

            if (queryVal && typeof queryVal === "object" && queryVal.hasOwnProperty("$in")) {
              if (!queryVal.$in.includes(itemVal)) return false;
            } else if (queryVal && typeof queryVal === "object" && queryVal.hasOwnProperty("$ne")) {
              if (itemVal === queryVal.$ne) return false;
            } else {
              const strItemVal = itemVal?.toString();
              const strQueryVal = queryVal?.toString();
              if (strItemVal !== strQueryVal) return false;
            }
          }
        }
        return true;
      });
    }
  }

  static async findById(modelName: string, id: string): Promise<any | null> {
    const { isFallback } = await connectToDatabase();

    if (!isFallback) {
      const Model = (models as any)[`${modelName}Model`];
      if (!Model) throw new Error(`Model ${modelName} not found`);
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const result = await Model.findById(id).lean().exec();
      return result ? { ...result, _id: result._id.toString() } : null;
    } else {
      const data = loadLocalData();
      const list = data[modelName] || [];
      return list.find((item) => item._id === id) || null;
    }
  }

  static async create(modelName: string, doc: Record<string, any>): Promise<any> {
    const { isFallback } = await connectToDatabase();
    const cleanDoc = { ...doc };

    if (modelName === "Employee") {
      cleanDoc.totalMonthlyEmploymentCost = (Number(cleanDoc.monthlyBaseSalary) || 0) +
        (Number(cleanDoc.employerPfCost) || 0) +
        (Number(cleanDoc.employerEsiCost) || 0) +
        (Number(cleanDoc.monthlyBonus) || 0) +
        (Number(cleanDoc.monthlyAllowances) || 0) +
        (Number(cleanDoc.otherMonthlyEmploymentCost) || 0);
    }

    if (!isFallback) {
      const Model = (models as any)[`${modelName}Model`];
      if (!Model) throw new Error(`Model ${modelName} not found`);
      const created = await Model.create(cleanDoc);
      const result = created.toObject();
      return { ...result, _id: result._id.toString() };
    } else {
      const data = loadLocalData();
      if (!data[modelName]) data[modelName] = [];
      const _id = generateId();
      const newRecord = {
        _id,
        ...cleanDoc,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      data[modelName].push(newRecord);
      saveLocalData(data);
      return newRecord;
    }
  }

  static async findOne(modelName: string, query: Record<string, any>): Promise<any | null> {
    const list = await this.find(modelName, query);
    return list.length > 0 ? list[0] : null;
  }

  static async update(modelName: string, id: string, updates: Record<string, any>): Promise<any | null> {
    const { isFallback } = await connectToDatabase();
    const cleanUpdates = { ...updates };
    delete cleanUpdates._id; // prevent primary key changes

    if (!isFallback) {
      const Model = (models as any)[`${modelName}Model`];
      if (!Model) throw new Error(`Model ${modelName} not found`);
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updated = await Model.findByIdAndUpdate(id, { $set: cleanUpdates }, { new: true }).lean().exec();
      return updated ? { ...updated, _id: updated._id.toString() } : null;
    } else {
      const data = loadLocalData();
      const list = data[modelName] || [];
      const idx = list.findIndex((item) => item._id === id);
      if (idx === -1) return null;

      const updatedRecord = {
        ...list[idx],
        ...cleanUpdates,
        updatedAt: new Date().toISOString(),
      };
      list[idx] = updatedRecord;
      data[modelName] = list;
      saveLocalData(data);
      return updatedRecord;
    }
  }

  static async delete(modelName: string, id: string, softDelete = true): Promise<boolean> {
    const { isFallback } = await connectToDatabase();

    if (!isFallback) {
      const Model = (models as any)[`${modelName}Model`];
      if (!Model) throw new Error(`Model ${modelName} not found`);
      if (!mongoose.Types.ObjectId.isValid(id)) return false;

      if (softDelete) {
        const updated = await Model.findByIdAndUpdate(id, { $set: { isDeleted: true } }).exec();
        return !!updated;
      } else {
        const deleted = await Model.findByIdAndDelete(id).exec();
        return !!deleted;
      }
    } else {
      const data = loadLocalData();
      const list = data[modelName] || [];
      const idx = list.findIndex((item) => item._id === id);
      if (idx === -1) return false;

      if (softDelete) {
        list[idx] = {
          ...list[idx],
          isDeleted: true,
          updatedAt: new Date().toISOString(),
        };
      } else {
        list.splice(idx, 1);
      }
      data[modelName] = list;
      saveLocalData(data);
      return true;
    }
  }
}
