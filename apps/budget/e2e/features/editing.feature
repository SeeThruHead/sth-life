Feature: Editing transactions
  A transaction can be changed after it is recorded: its date, payee, amount, category and memo. The
  balances and the month numbers move with it, including when its date moves into another month.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I add the category "Rent" to "Bills"
    And I assign "300.00" to "Groceries"
    And I record "Corner Store" spending "45.50" in "Groceries" with the memo "weekly shop" on "Chequing"

  Scenario: Changing a transaction's payee, amount, category and memo
    When I edit "Corner Store" to "Market" spending "60.00" in "Rent" with the memo "monthly"
    Then the register has an uncleared "Market" of "$60.00" in "Rent" with the memo "monthly"
    And the account "Chequing" shows "$940.00"
    And "Groceries" in "Bills" has "$300.00" assigned, "$0.00" activity and "$300.00" available
    And "Rent" in "Bills" has "$0.00" assigned, "-$60.00" activity and "-$60.00" available
    And the server stores the phone's "v1.TransactionEdited"

  Scenario: Moving a transaction into next month
    When I move "Corner Store" to the first day of next month
    Then "Groceries" in "Bills" has "$300.00" assigned, "$0.00" activity and "$300.00" available
    When I go to the next month
    Then "Groceries" in "Bills" has "$0.00" assigned, "-$45.50" activity and "$254.50" available
