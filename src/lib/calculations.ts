/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ActivityType, Complexity, ResourceType, COMPLEXITY_WEIGHTS } from '../types';

export function calculateHours(
  activityType: ActivityType,
  complexity: Complexity,
  resourceType: ResourceType
): number {
  
  // Poids de base dépendant de la complexité et du type d'activité

  const baseValue = COMPLEXITY_WEIGHTS[activityType][complexity];
  
  // Modificateurs spécifiques aux ressources, le cas échéant (point d'extension optionnel)
  // Pour l'instant, nous suivons le modèle UVCI standard
  let multiplier = 1;
  
  if (resourceType === 'exam' || resourceType === 'interactive') {
    multiplier = 1.5; // These take more effort
  } else if (resourceType === 'video') {
    multiplier = 2; // Video production is high effort
  }

  return baseValue * multiplier;
}


