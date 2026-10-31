Feature: Renaming and hiding categories
  A category keeps its money and its history when it is renamed, and the new name shows on the budget
  and in the register. Hiding a category takes it off the budget without touching its money; it waits
  under the hidden categories until it is shown again.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I assign "300.00" to "Groceries"

  Scenario: Renaming a category shows the new name everywhere
    When I record "Corner Store" spending "45.50" in "Groceries" with the memo "weekly shop" on "Chequing"
    And I rename the category "Groceries" to "Food"
    Then "Food" in "Bills" has "$300.00" assigned, "-$45.50" activity and "$254.50" available
    And the server stores the phone's "v1.CategoryRenamed"
    When I open the account "Chequing"
    Then the register has an uncleared "Corner Store" of "$45.50" in "Food" with the memo "weekly shop"
    When I reload the page
    Then "Food" in "Bills" has "$300.00" assigned, "-$45.50" activity and "$254.50" available

  Scenario: Hiding a category and showing it again
    When I hide the category "Groceries"
    Then the budget has no "Groceries"
    And "Groceries" is among the hidden categories
    And Ready to Assign is "$700.00"
    And the server stores the phone's "v1.CategoryHidden"
    When I show the hidden category "Groceries"
    Then "Groceries" in "Bills" has "$300.00" assigned, "$0.00" activity and "$300.00" available
    And the server stores the phone's "v1.CategoryShown"
