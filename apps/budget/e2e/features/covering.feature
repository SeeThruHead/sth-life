Feature: Covering overspending
  Spending more than a category has available makes it overspent. Its available badge offers to cover
  the overspending from another category, which moves the money across in the month and brings it back to zero.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I add the category "Fun" to "Bills"
    And I add the category "Gas" to "Bills"
    And I assign "100.00" to "Groceries"
    And I assign "200.00" to "Fun"
    And I assign "50.00" to "Gas"

  Scenario: Covering an overspent category from another one
    When I record "Corner Store" spending "130.00" in "Groceries" with the memo "" on "Chequing"
    Then "Groceries" in "Bills" has "$100.00" assigned, "-$130.00" activity and "-$30.00" available
    And "Groceries" is overspent
    When I cover "Groceries" from "Fun"
    Then "Groceries" in "Bills" has "$130.00" assigned, "-$130.00" activity and "$0.00" available
    And "Fun" in "Bills" has "$170.00" assigned, "$0.00" activity and "$170.00" available
    And Ready to Assign is "$650.00"
    And the server stores the phone's "v1.MoneyMoved"
    When I reload the page
    Then "Groceries" in "Bills" has "$130.00" assigned, "-$130.00" activity and "$0.00" available

  Scenario: All the overspending is covered at once from one category
    When I record "Corner Store" spending "130.00" in "Groceries" with the memo "" on "Chequing"
    And I record "Shell" spending "70.00" in "Gas" with the memo "" on "Chequing"
    Then the budget says "2 Overspent"
    When I cover all the overspending from "Fun"
    Then "Groceries" in "Bills" has "$130.00" assigned, "-$130.00" activity and "$0.00" available
    And "Gas" in "Bills" has "$70.00" assigned, "-$70.00" activity and "$0.00" available
    And "Fun" in "Bills" has "$150.00" assigned, "$0.00" activity and "$150.00" available
    And Ready to Assign is "$650.00"
    And nothing is overspent
    When I reload the page
    Then "Gas" in "Bills" has "$70.00" assigned, "-$70.00" activity and "$0.00" available

  Scenario: A source without enough covers what it can, and another covers the rest
    When I record "Corner Store" spending "130.00" in "Groceries" with the memo "" on "Chequing"
    And I record "Shell" spending "70.00" in "Gas" with the memo "" on "Chequing"
    And I record "Arcade" spending "180.00" in "Fun" with the memo "" on "Chequing"
    And I cover what I can of all the overspending from "Fun"
    Then the cover panel says "$30.00" is left to cover
    When I cover the rest from "Ready to Assign"
    Then "Groceries" in "Bills" has "$130.00" assigned, "-$130.00" activity and "$0.00" available
    And "Gas" in "Bills" has "$70.00" assigned, "-$70.00" activity and "$0.00" available
    And "Fun" in "Bills" has "$180.00" assigned, "-$180.00" activity and "$0.00" available
    And Ready to Assign is "$620.00"
    And nothing is overspent

  Scenario: An overspent category's inspector warns, and covering it can take two sources
    When I record "Corner Store" spending "130.00" in "Groceries" with the memo "" on "Chequing"
    And I record "Shell" spending "40.00" in "Gas" with the memo "" on "Chequing"
    And I open "Groceries" in the inspector
    Then the inspector warns "Overspent by $30.00"
    When I cover it from the inspector from "Gas"
    Then the cover panel says "$20.00" is left to cover
    When I cover the rest from "Fun"
    Then "Groceries" in "Bills" has "$130.00" assigned, "-$130.00" activity and "$0.00" available
    And "Gas" in "Bills" has "$40.00" assigned, "-$40.00" activity and "$0.00" available
    And "Fun" in "Bills" has "$180.00" assigned, "$0.00" activity and "$180.00" available
